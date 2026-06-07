import os
import httpx
import json
from typing import List, Optional

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
MODEL = "anthropic/claude-haiku-4-5"  # Fast + cheap via OpenRouter


async def chat_completion(
    messages: List[dict],
    system: Optional[str] = None,
    temperature: float = 0.3,
    max_tokens: int = 1024,
    json_mode: bool = False,
) -> str:
    """Call OpenRouter API with Claude model."""
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://shopagent.hackathon",
        "X-Title": "ShopAgent - AI Shopping Assistant",
    }

    payload = {
        "model": MODEL,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }

    if system:
        payload["messages"] = [{"role": "system", "content": system}] + messages

    if json_mode:
        payload["response_format"] = {"type": "json_object"}

    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(
            f"{OPENROUTER_BASE_URL}/chat/completions",
            headers=headers,
            json=payload,
        )
        response.raise_for_status()
        data = response.json()
        return data["choices"][0]["message"]["content"]


async def parse_search_intent(prompt: str) -> dict:
    """Parse user's shopping prompt into structured search params."""
    system = """You are a shopping search intent parser. Extract search parameters from user queries.
Return ONLY valid JSON with these fields:
{
  "query": "cleaned search query for product",
  "max_price": null or number (in INR),
  "min_rating": null or number (0-5),
  "brand": null or string,
  "category": null or string,
  "filters": []
}"""

    messages = [{"role": "user", "content": prompt}]
    result = await chat_completion(messages, system=system, json_mode=True, temperature=0.1)
    try:
        return json.loads(result)
    except:
        return {"query": prompt, "max_price": None, "min_rating": None, "brand": None, "category": None, "filters": []}


async def generate_agent_response(
    user_message: str,
    conversation_history: List[dict],
    context: str = "",
) -> str:
    """Generate conversational response from the shopping agent."""
    system = f"""You are ShopAgent, an AI shopping assistant that browses e-commerce sites like Flipkart and Amazon India for users.
You help users find products, compare options, and complete purchases.
Be concise, helpful, and proactive. Use ₹ for prices.
{f'Context: {context}' if context else ''}

When user asks to search/find/buy something, confirm you're starting the search.
When showing results, ask if they want to proceed with any product.
When user selects a product, ask for confirmation before purchasing.
Keep responses brief and action-oriented."""

    messages = conversation_history + [{"role": "user", "content": user_message}]
    return await chat_completion(messages, system=system, temperature=0.5, max_tokens=512)


async def rank_and_filter_products(products: list, intent: dict) -> list:
    """Use LLM to rank/filter products based on user intent."""
    if not products:
        return []

    system = """You are a product ranking assistant. Given a list of products and user intent, 
return the top products sorted by relevance, value, and match to requirements.
Return ONLY a JSON array of product IDs in order of recommendation."""

    product_summary = [
        {"id": p.get("id"), "title": p.get("title"), "price": p.get("price"),
         "rating": p.get("rating"), "platform": p.get("platform")}
        for p in products[:20]
    ]

    prompt = f"Intent: {json.dumps(intent)}\nProducts: {json.dumps(product_summary)}\nReturn top 8 product IDs as JSON array."
    messages = [{"role": "user", "content": prompt}]

    try:
        result = await chat_completion(messages, system=system, json_mode=True, temperature=0.1)
        data = json.loads(result)
        ranked_ids = data if isinstance(data, list) else data.get("ids", [])
        id_map = {p["id"]: p for p in products}
        ranked = [id_map[pid] for pid in ranked_ids if pid in id_map]
        remaining = [p for p in products if p["id"] not in ranked_ids]
        return ranked + remaining[:max(0, 8 - len(ranked))]
    except:
        return products[:8]