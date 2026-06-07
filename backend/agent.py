import asyncio
import json
import uuid
from typing import Optional
from fastapi import WebSocket

from llm import parse_search_intent, generate_agent_response, rank_and_filter_products
from scrapers import search_platform
from browser_agent import BrowserAgent
from models import AgentSession, Product


class ShoppingAgent:
    def __init__(self, session_id: str, websocket: WebSocket):
        self.session_id = session_id
        self.websocket = websocket
        self.conversation_history = []
        self.found_products = []
        self.selected_product = None
        self.current_intent = {}
        self._browser: Optional[BrowserAgent] = None
        self._credentials: Optional[dict] = None  # stored per session after user provides

    async def send(self, data: dict):
        await self.websocket.send_json(data)

    async def send_thinking(self, message: str):
        await self.send({"type": "thinking", "message": message})

    async def send_status(self, message: str, platform: str = None):
        await self.send({"type": "status", "message": message, "platform": platform})

    # ── browser event relay ────────────────────────────────────────────────

    async def _browser_step(self, data: dict):
        """Relay browser_agent events to the frontend."""
        await self.send(data)

    # ── chat ───────────────────────────────────────────────────────────────

    async def handle_chat(self, text: str, session: AgentSession):
        self.conversation_history.append({"role": "user", "content": text})

        search_keywords = ["find", "search", "buy", "get", "show", "look for", "need", "want", "looking for"]
        is_search = any(kw in text.lower() for kw in search_keywords)

        if is_search and not self.found_products:
            await self.handle_search(text, ["flipkart", "amazon"])
        elif self.found_products and any(kw in text.lower() for kw in ["buy", "purchase", "order", "proceed", "checkout"]):
            await self.send({
                "type": "purchase_prompt",
                "message": "Which product would you like to purchase? Click on a product card.",
                "products": [p.dict() if hasattr(p, 'dict') else p for p in self.found_products],
            })
        elif "under" in text.lower() or any(kw in text.lower() for kw in ["10k", "5k", "20k", "₹"]):
            # Refinement of existing search
            await self.handle_search(text, ["flipkart", "amazon"])
        else:
            context = ""
            if self.found_products:
                p0 = self.found_products[0]
                title = p0.get("title", "") if isinstance(p0, dict) else p0.title
                context = f"Currently showing {len(self.found_products)} products. Top result: {title}"
            response = await generate_agent_response(text, self.conversation_history[:-1], context)
            self.conversation_history.append({"role": "assistant", "content": response})
            await self.send({"type": "message", "text": response})

    # ── search (scraper + optional browser screenshots) ────────────────────

    async def handle_search(self, prompt: str, platforms: list):
        await self.send_thinking("Analyzing your request…")

        intent = await parse_search_intent(prompt)
        self.current_intent = intent
        query = intent.get("query", prompt)
        max_price = intent.get("max_price")
        min_rating = intent.get("min_rating")

        await self.send({
            "type": "search_started",
            "intent": intent,
            "message": f"Searching for: **{query}**"
                       + (f" under ₹{max_price:,.0f}" if max_price else "")
                       + (f" with {min_rating}+ rating" if min_rating else ""),
        })

        # ── Live browser screenshots while scraping ──
        browser = BrowserAgent(
            session_id=f"{self.session_id}_search",
            on_step=self._browser_step,
        )
        try:
            await browser.start()
            await self.send({"type": "browser_open", "message": "Browser opened — navigating to stores…"})

            # Fire both platform scrapes + live screenshots concurrently
            all_products = []

            async def scrape_with_ss(platform):
                _, screenshots = await browser.search_with_screenshots(platform, query, max_price)
                # Also run the real product extractor
                products = await search_platform(
                    platform, query, max_price=max_price, min_rating=min_rating,
                    session_id=f"{self.session_id}_{platform}"
                )
                await self.send({
                    "type": "platform_done",
                    "platform": platform,
                    "count": len(products),
                    "message": f"Found {len(products)} products on {platform.capitalize()}",
                    "screenshots": screenshots,
                })
                return products

            # Run platforms sequentially in the single browser (can't parallelise one browser)
            for platform in platforms:
                await self.send_status(f"Browsing {platform.capitalize()}…", platform)
                try:
                    results = await scrape_with_ss(platform)
                    all_products.extend(results)
                except Exception as e:
                    await self.send_status(f"Could not load {platform}: {e}", platform)

        finally:
            await browser.stop()

        if not all_products:
            await self.send({"type": "no_results", "message": "No products found. Try a different search."})
            return

        await self.send_thinking("Ranking results by best value & match…")
        ranked = await rank_and_filter_products(all_products, intent)
        self.found_products = ranked

        await self.send({
            "type": "results",
            "products": ranked,
            "total": len(ranked),
            "message": f"Found {len(ranked)} matching products! Here are the best options:",
        })
        self.conversation_history.append({
            "role": "assistant",
            "content": f"Found {len(ranked)} products for '{query}'. Showing best options.",
        })

    # ── purchase selection ─────────────────────────────────────────────────

    async def handle_purchase(self, product: dict, session: AgentSession):
        self.selected_product = product
        await self.send({
            "type": "purchase_confirm",
            "product": product,
            "message": (
                f"You selected **{product['title']}** for "
                f"**₹{product['price']:,.0f}** from {product['platform'].capitalize()}. "
                "Shall I open the browser and complete the purchase for you?"
            ),
            "questions": [
                {"id": "proceed", "text": "Yes — browse & checkout for me"},
                {"id": "cancel",  "text": "Cancel"},
            ],
        })

    # ── confirm + full browser automation ─────────────────────────────────

    async def handle_confirm_purchase(self, message: dict, session: AgentSession):
        if not message.get("confirmed") or not self.selected_product:
            await self.send({"type": "message", "text": "Purchase cancelled. Let me know if you'd like other options!"})
            return

        product = self.selected_product
        platform = product.get("platform", "")

        # Check if credentials were sent with the message
        credentials = message.get("credentials") or self._credentials

        await self.send({
            "type": "browser_automation_start",
            "message": f"🤖 Starting browser automation on {platform.capitalize()}…",
            "platform": platform,
        })

        browser = BrowserAgent(
            session_id=f"{self.session_id}_purchase",
            on_step=self._browser_step,
        )

        try:
            await browser.start()
            result = await browser.open_and_purchase(product, credentials=credentials)

            if result.get("status") == "needs_login":
                await self.send({
                    "type": "login_required",
                    "platform": platform,
                    "message": f"Please provide your {platform.capitalize()} login credentials to continue.",
                    "screenshot": result.get("screenshot"),
                })
            elif result.get("status") in ("checkout_reached", "manual"):
                ss = result.get("screenshot", "")
                await self.send({
                    "type": "purchase_ready",
                    "product": product,
                    "screenshot": ss,
                    "product_url": result.get("url", product.get("url")),
                    "checkout_url": result.get("url", product.get("url")),
                    "step": result.get("step", ""),
                    "message": result.get("message", f"Checkout reached! Complete your purchase on {platform.capitalize()}."),
                    "action_url": result.get("url", product.get("url")),
                    "platform": platform,
                })
            else:
                await self.send({
                    "type": "purchase_ready",
                    "product": product,
                    "product_url": product.get("url"),
                    "message": f"Ready to purchase. Click below to open {platform.capitalize()}.",
                    "action_url": product.get("url"),
                    "platform": platform,
                })
        except Exception as e:
            print(f"Browser purchase error: {e}")
            await self.send({
                "type": "purchase_ready",
                "product": product,
                "product_url": product.get("url"),
                "message": f"Browser automation encountered an issue. Tap below to complete on {platform.capitalize()}.",
                "action_url": product.get("url"),
                "platform": platform,
            })
        finally:
            await browser.stop()

    # ── credentials ────────────────────────────────────────────────────────

    async def handle_credentials(self, message: dict, session: AgentSession):
        """User provided login credentials — store and retry purchase."""
        self._credentials = {
            "email": message.get("email", ""),
            "password": message.get("password", ""),
        }
        if self.selected_product:
            await self.send({"type": "message", "text": "Got it! Retrying with your credentials…"})
            await self.handle_confirm_purchase(
                {"confirmed": True, "credentials": self._credentials}, session
            )
        else:
            await self.send({"type": "message", "text": "Credentials saved! Select a product to purchase."})

    async def cleanup(self):
        if self._browser:
            await self._browser.stop()
