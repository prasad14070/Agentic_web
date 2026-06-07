"""
BrowserAgent: Realistic Playwright-based automation for ShopAgent.
Handles login detection, navigation, add-to-cart, and checkout flows.
Streams screenshots back to frontend in real time.
"""

import asyncio
import base64
import os
import re
import uuid
from typing import Optional, Callable, Awaitable

from playwright.async_api import async_playwright, Page, BrowserContext

SCREENSHOT_DIR = "/tmp/screenshots"
os.makedirs(SCREENSHOT_DIR, exist_ok=True)


class BrowserAgent:
    """
    Drives a real Chromium browser to navigate e-commerce sites,
    handle login, add products to cart, and walk through checkout.
    """

    def __init__(
        self,
        session_id: str,
        on_step: Optional[Callable[[dict], Awaitable[None]]] = None,
    ):
        self.session_id = session_id
        self.on_step = on_step  # async callback -> sends WS events
        self._pw = None
        self._browser = None
        self._context: Optional[BrowserContext] = None
        self._page: Optional[Page] = None

    # ── lifecycle ──────────────────────────────────────────────────────────

    async def start(self):
        self._pw = await async_playwright().start()
        self._browser = await self._pw.chromium.launch(
            headless=True,
            args=[
                "--no-sandbox", "--disable-setuid-sandbox",
                "--disable-dev-shm-usage", "--disable-gpu",
                "--no-zygote", "--single-process",
            ],
        )
        self._context = await self._browser.new_context(
            viewport={"width": 1280, "height": 800},
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0.0.0 Safari/537.36"
            ),
            locale="en-IN",
            timezone_id="Asia/Kolkata",
        )
        # Block heavy assets to keep screenshots snappy
        await self._context.route(
            "**/*.{woff,woff2,ttf,otf,mp4,webm}",
            lambda r: r.abort(),
        )
        self._page = await self._context.new_page()

    async def stop(self):
        try:
            if self._browser:
                await self._browser.close()
            if self._pw:
                await self._pw.stop()
        except Exception:
            pass

    # ── screenshot helper ──────────────────────────────────────────────────

    async def screenshot(self, label: str = "") -> str:
        """Take screenshot, save to disk, return filename."""
        filename = f"{self.session_id}_{uuid.uuid4().hex[:8]}.jpg"
        path = os.path.join(SCREENSHOT_DIR, filename)
        try:
            await self._page.screenshot(
                path=path, type="jpeg", quality=72, full_page=False
            )
        except Exception:
            pass
        return filename

    async def _emit(self, event: str, message: str, screenshot: str = None, extra: dict = None):
        if not self.on_step:
            return
        data = {"type": "browser_step", "event": event, "message": message}
        if screenshot:
            data["screenshot"] = screenshot
        if extra:
            data.update(extra)
        await self.on_step(data)

    # ── main entry point ───────────────────────────────────────────────────

    async def open_and_purchase(
        self,
        product: dict,
        credentials: Optional[dict] = None,
    ) -> dict:
        """
        Full purchase flow:
        1. Open product page
        2. Detect & handle login if needed
        3. Add to cart / Buy Now
        4. Walk through checkout steps
        Returns dict with status and final URL.
        """
        platform = product.get("platform", "")
        url = product.get("url", "")

        await self._emit("navigate", f"Opening {platform.capitalize()} product page…")
        try:
            await self._page.goto(url, wait_until="domcontentloaded", timeout=30000)
            await asyncio.sleep(1.5)
        except Exception as e:
            return {"status": "error", "message": str(e)}

        ss = await self.screenshot("product_page")
        await self._emit("loaded", "Product page loaded", ss)

        # ── dismiss popups ──
        await self._dismiss_popups(platform)

        # ── check login state ──
        logged_in = await self._check_logged_in(platform)
        if not logged_in:
            await self._emit("login_required", f"Not logged in — initiating {platform.capitalize()} login…")
            if credentials:
                await self._do_login(platform, credentials)
            else:
                ss = await self.screenshot("login_prompt")
                await self._emit(
                    "login_needed",
                    f"Login required on {platform.capitalize()}. Please provide credentials.",
                    ss,
                    {"needs_login": True, "platform": platform},
                )
                return {"status": "needs_login", "platform": platform}

        # ── add to cart / buy now ──
        result = await self._add_to_cart(platform)

        if result == "added":
            ss = await self.screenshot("cart")
            await self._emit("cart_added", "✅ Added to cart!", ss)
            checkout_result = await self._proceed_to_checkout(platform)
            return checkout_result
        elif result == "buy_now":
            ss = await self.screenshot("buy_now")
            await self._emit("buy_now_clicked", "Proceeding to Buy Now checkout…", ss)
            checkout_result = await self._proceed_to_checkout(platform)
            return checkout_result
        else:
            ss = await self.screenshot("no_button")
            await self._emit("manual_required", "Could not automate — please complete on site", ss)
            return {"status": "manual", "url": self._page.url, "screenshot": ss}

    # ── login ──────────────────────────────────────────────────────────────

    async def _check_logged_in(self, platform: str) -> bool:
        try:
            if platform == "amazon":
                el = await self._page.query_selector("#nav-link-accountList-nav-line-1")
                text = await el.inner_text() if el else ""
                return bool(text and "hello" in text.lower())
            elif platform == "flipkart":
                el = await self._page.query_selector("._3PdULn, ._2Kn22P")
                if el:
                    text = await el.inner_text()
                    return "login" not in text.lower()
        except Exception:
            pass
        return False

    async def _do_login(self, platform: str, credentials: dict):
        email = credentials.get("email", "")
        password = credentials.get("password", "")

        await self._emit("logging_in", f"Navigating to {platform} login page…")

        try:
            if platform == "amazon":
                await self._page.goto(
                    "https://www.amazon.in/ap/signin",
                    wait_until="domcontentloaded",
                    timeout=20000,
                )
                await asyncio.sleep(1)
                ss = await self.screenshot("amazon_login")
                await self._emit("login_page", "Amazon sign-in page", ss)

                # Email step
                await self._page.fill("#ap_email", email)
                await self._page.click("#continue")
                await asyncio.sleep(1)

                # Password step
                await self._page.fill("#ap_password", password)
                ss = await self.screenshot("password_filled")
                await self._emit("credentials_entered", "Credentials entered", ss)
                await self._page.click("#signInSubmit")
                await asyncio.sleep(2)

                ss = await self.screenshot("after_login")
                await self._emit("login_done", "Login attempted — checking result…", ss)

            elif platform == "flipkart":
                await self._page.goto(
                    "https://www.flipkart.com",
                    wait_until="domcontentloaded",
                    timeout=20000,
                )
                await asyncio.sleep(1)
                # Click login button
                try:
                    await self._page.click("text=Login", timeout=5000)
                    await asyncio.sleep(1)
                except Exception:
                    pass

                ss = await self.screenshot("flipkart_login")
                await self._emit("login_page", "Flipkart login form", ss)

                # Fill email/phone
                try:
                    await self._page.fill("input[type='text']", email)
                    await self._page.fill("input[type='password']", password)
                    ss = await self.screenshot("credentials")
                    await self._emit("credentials_entered", "Credentials entered", ss)
                    await self._page.click("button[type='submit']")
                    await asyncio.sleep(2)
                    ss = await self.screenshot("after_login")
                    await self._emit("login_done", "Login attempted", ss)
                except Exception as e:
                    await self._emit("login_error", f"Login form not found: {e}")
        except Exception as e:
            await self._emit("login_error", f"Login failed: {e}")

    # ── popups ─────────────────────────────────────────────────────────────

    async def _dismiss_popups(self, platform: str):
        """Dismiss login/cookie popups."""
        popup_selectors = [
            "button._2KpZ6l._2doB4z",   # Flipkart login popup
            "button[data-dismiss]",
            "[aria-label='Close']",
            ".modal-close",
        ]
        for sel in popup_selectors:
            try:
                el = await self._page.query_selector(sel)
                if el and await el.is_visible():
                    await el.click(timeout=2000)
                    await asyncio.sleep(0.5)
            except Exception:
                pass

    # ── add to cart ────────────────────────────────────────────────────────

    async def _add_to_cart(self, platform: str) -> str:
        """Try Add to Cart, then Buy Now. Returns 'added' | 'buy_now' | 'failed'."""
        await self._emit("finding_button", "Looking for Add to Cart / Buy Now button…")

        if platform == "amazon":
            # Try Add to Cart first
            for sel in ["#add-to-cart-button", "#addToCart", ".a-button-input[name='submit.add-to-cart']"]:
                try:
                    btn = await self._page.query_selector(sel)
                    if btn and await btn.is_visible():
                        await btn.click()
                        await asyncio.sleep(2)
                        return "added"
                except Exception:
                    pass
            # Buy Now fallback
            for sel in ["#buy-now-button", "#buyNow"]:
                try:
                    btn = await self._page.query_selector(sel)
                    if btn and await btn.is_visible():
                        await btn.click()
                        await asyncio.sleep(2)
                        return "buy_now"
                except Exception:
                    pass

        elif platform == "flipkart":
            for sel in ["._2KpZ6l._3NWhad._2Ro7As", "._2KpZ6l.QqFHMw", "button._2KpZ6l"]:
                try:
                    btns = await self._page.query_selector_all(sel)
                    for btn in btns:
                        text = await btn.inner_text()
                        if "cart" in text.lower():
                            await btn.click()
                            await asyncio.sleep(2)
                            return "added"
                        if "buy" in text.lower():
                            await btn.click()
                            await asyncio.sleep(2)
                            return "buy_now"
                except Exception:
                    pass

        return "failed"

    # ── checkout ───────────────────────────────────────────────────────────

    async def _proceed_to_checkout(self, platform: str) -> dict:
        await self._emit("checkout_start", "Proceeding to checkout…")

        try:
            if platform == "amazon":
                # Navigate to cart first if add-to-cart was used
                current = self._page.url
                if "cart" not in current and "checkout" not in current:
                    await self._page.goto("https://www.amazon.in/gp/cart/view.html", timeout=20000)
                    await asyncio.sleep(1.5)

                ss = await self.screenshot("cart_page")
                await self._emit("cart_page", "Cart loaded", ss)

                # Click proceed to checkout
                for sel in ["input[name='proceedToRetailCheckout']", "#hlb-ptc-btn-native", ".a-button-checkout"]:
                    try:
                        btn = await self._page.query_selector(sel)
                        if btn and await btn.is_visible():
                            await btn.click()
                            await asyncio.sleep(2)
                            break
                    except Exception:
                        pass

                ss = await self.screenshot("checkout_page")
                await self._emit("checkout_page", "Checkout page reached!", ss)

                # Check if we need address
                address_field = await self._page.query_selector("#enterAddressFullName, #address-ui-widgets-enterAddressFullName")
                if address_field:
                    await self._emit("address_required", "Address entry required — please complete on site")
                    return {
                        "status": "checkout_reached",
                        "step": "address",
                        "url": self._page.url,
                        "screenshot": ss,
                        "message": "Reached checkout! Address entry required — opening browser for you.",
                    }

                return {
                    "status": "checkout_reached",
                    "step": "payment",
                    "url": self._page.url,
                    "screenshot": ss,
                    "message": "🎉 Reached checkout! Please complete payment.",
                }

            elif platform == "flipkart":
                ss = await self.screenshot("flipkart_checkout")
                await self._emit("checkout_page", "Flipkart checkout reached!", ss)
                return {
                    "status": "checkout_reached",
                    "step": "payment",
                    "url": self._page.url,
                    "screenshot": ss,
                    "message": "🎉 Reached Flipkart checkout! Please complete payment.",
                }

        except Exception as e:
            ss = await self.screenshot("checkout_error")
            await self._emit("checkout_error", f"Checkout error: {e}", ss)
            return {"status": "error", "message": str(e), "screenshot": ss}

        return {"status": "done", "url": self._page.url}

    # ── search with screenshots ────────────────────────────────────────────

    async def search_with_screenshots(self, platform: str, query: str, max_price: float = None) -> tuple[list, list]:
        """
        Search and return (products, screenshot_filenames).
        """
        screenshots = []
        products = []

        if platform == "amazon":
            url = f"https://www.amazon.in/s?k={query.replace(' ', '+')}"
            if max_price:
                url += f"&rh=p_36%3A0-{int(max_price * 100)}"
        else:
            url = f"https://www.flipkart.com/search?q={query.replace(' ', '+')}"

        await self._emit("navigate", f"Opening {platform.capitalize()}…")
        await self._page.goto(url, wait_until="domcontentloaded", timeout=30000)
        await asyncio.sleep(1.5)

        ss = await self.screenshot(f"{platform}_search")
        screenshots.append(ss)
        await self._emit("search_page", f"{platform.capitalize()} search results loaded", ss)

        # Scroll for more results
        await self._page.evaluate("window.scrollBy(0, 400)")
        await asyncio.sleep(0.5)
        ss2 = await self.screenshot(f"{platform}_scroll")
        screenshots.append(ss2)

        return products, screenshots
