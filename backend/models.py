from pydantic import BaseModel
from typing import Optional, List, Any
from datetime import datetime


class Product(BaseModel):
    id: str
    title: str
    price: float
    original_price: Optional[float] = None
    rating: Optional[float] = None
    reviews_count: Optional[int] = None
    platform: str
    url: str
    image_url: Optional[str] = None
    in_stock: bool = True
    discount_percent: Optional[float] = None
    seller: Optional[str] = None
    delivery_info: Optional[str] = None


class SearchRequest(BaseModel):
    prompt: str
    platforms: List[str] = ["flipkart", "amazon"]
    session_id: Optional[str] = None


class PurchaseRequest(BaseModel):
    product_id: str
    session_id: str
    user_details: Optional[dict] = None


class AgentSession(BaseModel):
    session_id: str
    conversation_history: List[dict] = []
    found_products: List[Product] = []
    selected_product: Optional[Product] = None
    purchase_stage: str = "idle"  # idle, searching, reviewing, confirming, purchasing
    user_details: Optional[dict] = None
    created_at: datetime = datetime.now()
