# 🛒 ShopAgent — AI Shopping Assistant

**Microsoft Build AI Hackathon Project**

An AI-powered shopping agent that browses Flipkart & Amazon, finds products matching your requirements, and guides you through purchase — all through a conversational interface.

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────┐
│                  Frontend                    │
│  React + Vite │ WebSocket client            │
│  Chat UI + Product Grid + Purchase Flow      │
└──────────────────┬──────────────────────────┘
                   │ WebSocket (ws://localhost:8000)
┌──────────────────▼──────────────────────────┐
│               Backend (FastAPI)              │
│  ShoppingAgent │ WebSocket server           │
│  LLM Orchestration (OpenRouter/Claude)       │
│  ┌──────────────┬──────────────┐            │
│  │  Flipkart    │   Amazon     │            │
│  │  Playwright  │  Playwright  │            │
│  │  Scraper     │  Scraper     │            │
│  └──────────────┴──────────────┘            │
└─────────────────────────────────────────────┘
```

## 🚀 Quick Start

### Prerequisites
- Docker & Docker Compose
- OpenRouter API key → https://openrouter.ai/keys

### 1. Clone / extract the project
```bash
unzip shopagent.zip
cd shopagent
```

### 2. Set your API key
```bash
cp .env.example .env
# Edit .env and paste your OpenRouter key
```

### 3. Run with Docker Compose
```bash
docker-compose up --build
```

### 4. Open the app
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API docs: http://localhost:8000/docs

---

## 💬 How It Works

### Search Flow
1. User types a prompt: *"Find Nike shoes under ₹7000 with 4+ rating"*
2. LLM parses intent → extracts query, price limit, rating filter
3. Playwright browsers open Flipkart & Amazon concurrently
4. Products scraped, filtered, returned
5. LLM ranks products by best value & match
6. Results shown in product grid

### Purchase Flow
1. User clicks **Buy Now** on a product card
2. Agent confirms product details
3. On confirmation, Playwright opens the product page
4. Screenshot shown as preview
5. User redirected to complete purchase on the platform

---

## 📁 Project Structure

```
shopagent/
├── docker-compose.yml
├── .env.example
│
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── main.py          # FastAPI app, WebSocket server
│   ├── agent.py         # ShoppingAgent orchestrator
│   ├── scrapers.py      # Playwright scrapers (Flipkart + Amazon)
│   ├── llm.py           # OpenRouter/Claude API client
│   └── models.py        # Pydantic models
│
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── App.jsx              # Main app layout
        ├── main.jsx
        ├── hooks/
        │   └── useShopAgent.js  # WebSocket hook
        └── components/
            ├── ProductCard.jsx  # Product display
            ├── ChatMessage.jsx  # Chat bubble
            └── PurchaseModal.jsx # Purchase confirmation
```

---

## 🔧 Configuration

### Changing the AI Model
In `backend/llm.py`:
```python
MODEL = "anthropic/claude-3.5-sonnet"  # Change to any OpenRouter model
```

Popular alternatives:
- `anthropic/claude-3-haiku` (faster, cheaper)
- `openai/gpt-4o`
- `google/gemini-pro`

### Adding More Platforms
1. Create a new scraper class in `scrapers.py` extending `BaseScraper`
2. Add the platform to `search_platform()` function
3. Add platform toggle in frontend `App.jsx`

---

## 🛠️ Development (without Docker)

### Backend
```bash
cd backend
pip install -r requirements.txt
playwright install chromium
playwright install-deps chromium
uvicorn main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

---

## ⚠️ Notes

- **Rate limiting**: Add delays between searches to avoid being blocked
- **Site changes**: Scrapers may need selector updates if Flipkart/Amazon changes their HTML
- **VPN**: Some regions may need proxy configuration in `scrapers.py`
- **Purchase completion**: The agent takes you to the product page; actual checkout requires login on the platform

---

## 🏆 Hackathon Features

- ✅ Real-time AI agent with WebSocket streaming
- ✅ Concurrent multi-platform search
- ✅ LLM-powered intent parsing & product ranking  
- ✅ Playwright-based browser automation
- ✅ Purchase confirmation flow with live screenshots
- ✅ Conversational follow-up support
- ✅ Fully Dockerized deployment
