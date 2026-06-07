import asyncio
import json
import os
import uuid
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from dotenv import load_dotenv

from agent import ShoppingAgent
from models import AgentSession

load_dotenv()

app = FastAPI(title="ShopAgent API", version="2.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])

sessions: dict[str, AgentSession] = {}
os.makedirs("/tmp/screenshots", exist_ok=True)


@app.get("/health")
async def health():
    return {"status": "ok", "message": "ShopAgent v2 running"}


@app.websocket("/ws/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    await websocket.accept()

    if session_id not in sessions:
        sessions[session_id] = AgentSession(session_id=session_id)

    session = sessions[session_id]
    agent = ShoppingAgent(session_id=session_id, websocket=websocket)

    try:
        await websocket.send_json({
            "type": "connected",
            "message": "ShopAgent v2 connected. Tell me what you're looking for!",
        })

        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            msg_type = message.get("type", "chat")

            if msg_type == "search":
                await agent.handle_search(
                    message["prompt"],
                    message.get("platforms", ["flipkart", "amazon"]),
                )
            elif msg_type == "chat":
                await agent.handle_chat(message["text"], session)
            elif msg_type == "purchase":
                await agent.handle_purchase(message["product"], session)
            elif msg_type == "confirm_purchase":
                await agent.handle_confirm_purchase(message, session)
            elif msg_type == "credentials":
                await agent.handle_credentials(message, session)
            elif msg_type == "cancel":
                await agent.cleanup()
                await websocket.send_json({"type": "cancelled", "message": "Cancelled."})

    except WebSocketDisconnect:
        await agent.cleanup()
    except Exception as e:
        print(f"Error in session {session_id}: {e}")
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass
        await agent.cleanup()


@app.get("/screenshot/{filename}")
async def get_screenshot(filename: str):
    path = f"/tmp/screenshots/{filename}"
    if os.path.exists(path):
        return FileResponse(path, media_type="image/jpeg")
    raise HTTPException(status_code=404, detail="Screenshot not found")
