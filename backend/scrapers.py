import asyncio
import uuid
import json
import re
from typing import Optional
from playwright.async_api import async_playwright, Page, Browser


class BaseScraper:
    def __init__(self, session_id: str, headless: bool = True):
        self.session_id = session_id
        self.headless = headless
        self.browser: Optional[Browser] = None
        self.page: Optional[Page] = None
        self._pw = None

    async def init(self):
        self._pw = await async_playwright().start()
        self.browser = await self._pw.chromium.launch(
            headless=self.headless,
            args=[
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-dev-shm-usage",
                "--disable-accelerated-2d-canvas",
                "--no-zygote",
                "--single-process",
                "--disable-gpu",
            ]
        )
        context = await self.browser.new_context(
            viewport={"width": 1280, "height": 800},
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            locale="en-IN",
        )
        self.page = await context.new_page()
        # Block images/fonts to speed up scraping
        await self.page.route("**/*.{woff,woff2,ttf,otf}", lambda r: r.abort())

    async def screenshot(self, name: str = None) -> str:
        if not self.page:
            return ""
        filename = f"{self.session_id}_{name or uuid.uuid4().hex[:8]}.jpg"
        path = f"/tmp/screenshots/{filename}"
        await self.page.screenshot(path=path, type="jpeg", quality=70, full_page=False)
        return filename

    async def cleanup(self):
        try:
            if self.browser:
                await self.browser.close()
            if self._pw:
                await self._pw.stop()
        except:
            pass


class FlipkartScraper(BaseScraper):
    BASE_URL = "https://www.flipkart.com"

    async def search(self, query: str, max_price: Optional[float] = None, min_rating: Optional[float] = None) -> list:
        await self.init()
        products = []
        try:
            search_url = f"{self.BASE_URL}/search?q={query.replace(' ', '+')}&sort=relevance"
            if max_price:
                search_url += f"&p%5B%5D=facets.price_range.from%3DMin&p%5B%5D=facets.price_range.to%3D{int(max_price)}"

            await self.page.goto(search_url, wait_until="domcontentloaded", timeout=30000)
            await asyncio.sleep(2)

            # Close login popup if present
            try:
                await self.page.click("button._2KpZ6l._2doB4z", timeout=3000)
            except:
                pass

            # Try to find product cards - Flipkart has multiple layouts
            selectors_to_try = [
                "div[data-id]",
                "._1AtVbE",
                "._13oc-S",
                ".s1Q9rs",
            ]

            items = []
            for sel in selectors_to_try:
                items = await self.page.query_selector_all(sel)
                if len(items) > 3:
                    break

            for item in items[:15]:
                try:
                    product = await self._extract_product(item)
                    if product:
                        # Apply filters
                        if max_price and product["price"] > max_price:
                            continue
                        if min_rating and product.get("rating") and product["rating"] < min_rating:
                            continue
                        products.append(product)
                except Exception as e:
                    continue

        except Exception as e:
            print(f"Flipkart scrape error: {e}")
        finally:
            await self.cleanup()

        return products

    async def _extract_product(self, item) -> Optional[dict]:
        try:
            # Title
            title_el = await item.query_selector("a[title], ._4rR01T, .IRpwTa, .s1Q9rs")
            title = await title_el.inner_text() if title_el else None
            if not title or len(title) < 5:
                return None

            # Price
            price_el = await item.query_selector("._30jeq3, ._1_WHN1")
            price_text = await price_el.inner_text() if price_el else "0"
            price = self._parse_price(price_text)
            if not price:
                return None

            # Original price
            orig_el = await item.query_selector("._3I9_wc")
            orig_text = await orig_el.inner_text() if orig_el else None
            original_price = self._parse_price(orig_text) if orig_text else None

            # Rating
            rating_el = await item.query_selector("._3LWZlK")
            rating_text = await rating_el.inner_text() if rating_el else None
            rating = float(rating_text) if rating_text else None

            # URL
            link_el = await item.query_selector("a[href]")
            href = await link_el.get_attribute("href") if link_el else None
            url = f"{self.BASE_URL}{href}" if href and href.startswith("/") else href

            # Image
            img_el = await item.query_selector("img._396cs4, img._2r_T1I, img")
            img_url = await img_el.get_attribute("src") if img_el else None

            # Reviews count
            reviews_el = await item.query_selector("span._2_R_DZ, ._13vcmD")
            reviews_text = await reviews_el.inner_text() if reviews_el else ""
            reviews_count = self._parse_count(reviews_text)

            discount = None
            if original_price and original_price > price:
                discount = round((original_price - price) / original_price * 100)

            return {
                "id": f"fk_{uuid.uuid4().hex[:8]}",
                "title": title.strip(),
                "price": price,
                "original_price": original_price,
                "rating": rating,
                "reviews_count": reviews_count,
                "platform": "flipkart",
                "url": url or "",
                "image_url": img_url,
                "in_stock": True,
                "discount_percent": discount,
                "seller": "Flipkart",
                "delivery_info": "Free delivery",
            }
        except Exception as e:
            return None

    def _parse_price(self, text: str) -> Optional[float]:
        if not text:
            return None
        cleaned = re.sub(r"[^\d.]", "", text.replace(",", ""))
        try:
            return float(cleaned)
        except:
            return None

    def _parse_count(self, text: str) -> Optional[int]:
        if not text:
            return None
        match = re.search(r"[\d,]+", text)
        if match:
            return int(match.group().replace(",", ""))
        return None


class AmazonScraper(BaseScraper):
    BASE_URL = "https://www.amazon.in"

    async def search(self, query: str, max_price: Optional[float] = None, min_rating: Optional[float] = None) -> list:
        await self.init()
        products = []
        try:
            search_url = f"{self.BASE_URL}/s?k={query.replace(' ', '+')}&ref=sr_st_relevancerank"
            if max_price:
                search_url += f"&rh=p_36%3A0-{int(max_price * 100)}"

            await self.page.goto(search_url, wait_until="domcontentloaded", timeout=30000)
            await asyncio.sleep(2)

            items = await self.page.query_selector_all('[data-component-type="s-search-result"]')

            for item in items[:15]:
                try:
                    product = await self._extract_product(item)
                    if product:
                        if max_price and product["price"] > max_price:
                            continue
                        if min_rating and product.get("rating") and product["rating"] < min_rating:
                            continue
                        products.append(product)
                except:
                    continue

        except Exception as e:
            print(f"Amazon scrape error: {e}")
        finally:
            await self.cleanup()

        return products

    async def _extract_product(self, item) -> Optional[dict]:
        try:
            # Title
            title_el = await item.query_selector("h2 a span, h2 span")
            title = await title_el.inner_text() if title_el else None
            if not title or len(title) < 5:
                return None

            # Price - whole + fraction
            whole_el = await item.query_selector(".a-price-whole")
            fraction_el = await item.query_selector(".a-price-fraction")
            whole = await whole_el.inner_text() if whole_el else None
            fraction = await fraction_el.inner_text() if fraction_el else "00"

            if not whole:
                return None

            price_str = whole.replace(",", "").replace(".", "") + "." + fraction.replace(".", "")
            price = float(re.sub(r"[^\d.]", "", price_str))
            if not price:
                return None

            # Original price
            orig_el = await item.query_selector(".a-text-price .a-offscreen")
            orig_text = await orig_el.inner_text() if orig_el else None
            original_price = None
            if orig_text:
                orig_clean = re.sub(r"[^\d.]", "", orig_text.replace(",", ""))
                try:
                    original_price = float(orig_clean)
                except:
                    pass

            # Rating
            rating_el = await item.query_selector(".a-icon-alt")
            rating_text = await rating_el.inner_text() if rating_el else None
            rating = None
            if rating_text:
                match = re.search(r"[\d.]+", rating_text)
                if match:
                    rating = float(match.group())

            # Reviews
            reviews_el = await item.query_selector('[aria-label*="ratings"], .a-size-base.s-underline-text')
            reviews_text = await reviews_el.get_attribute("aria-label") if reviews_el else ""
            if not reviews_text:
                reviews_text = await reviews_el.inner_text() if reviews_el else ""
            reviews_count = None
            match = re.search(r"[\d,]+", reviews_text or "")
            if match:
                reviews_count = int(match.group().replace(",", ""))

            # URL
            link_el = await item.query_selector("h2 a")
            href = await link_el.get_attribute("href") if link_el else None
            url = f"{self.BASE_URL}{href}" if href and href.startswith("/") else href

            # Image
            img_el = await item.query_selector(".s-image")
            img_url = await img_el.get_attribute("src") if img_el else None

            # Delivery
            delivery_el = await item.query_selector('[aria-label*="delivery"], .a-color-secondary.a-size-base')
            delivery_text = await delivery_el.inner_text() if delivery_el else "Check delivery"

            # Sponsored badge
            sponsored_el = await item.query_selector('.puis-sponsored-label-text')
            is_sponsored = sponsored_el is not None

            discount = None
            if original_price and original_price > price:
                discount = round((original_price - price) / original_price * 100)

            return {
                "id": f"amz_{uuid.uuid4().hex[:8]}",
                "title": title.strip(),
                "price": price,
                "original_price": original_price,
                "rating": rating,
                "reviews_count": reviews_count,
                "platform": "amazon",
                "url": url or "",
                "image_url": img_url,
                "in_stock": True,
                "discount_percent": discount,
                "seller": "Amazon",
                "delivery_info": delivery_text.strip() if delivery_text else "Check delivery",
                "sponsored": is_sponsored,
            }
        except Exception as e:
            return None


async def search_platform(platform: str, query: str, max_price=None, min_rating=None, session_id="default") -> list:
    """Search a single platform and return products."""
    if platform == "flipkart":
        scraper = FlipkartScraper(session_id=session_id)
    elif platform == "amazon":
        scraper = AmazonScraper(session_id=session_id)
    else:
        return []

    try:
        return await scraper.search(query, max_price=max_price, min_rating=min_rating)
    except Exception as e:
        print(f"Error scraping {platform}: {e}")
        return []
