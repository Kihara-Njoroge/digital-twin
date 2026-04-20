from __future__ import annotations

import os
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .assistant import CareerAssistant
from .config import AppConfig, get_env
from .contacts import record_contact_if_present
from .paths import REPO_ROOT
from .resume import extract_resume_text
from .text import content_to_text, initial_history

load_dotenv(REPO_ROOT / ".env", override=True)

EXAMPLE_QUESTIONS = [
    "What problems does this candidate solve best?",
    "Summarize for a hiring manager in 100 words",
    "Best fit for AI engineering roles?",
    "Top 3 technical strengths?",
    "Relevant leadership or mentorship experience?",
    "What industries have they worked in?",
]

_config = AppConfig()
_resume_text = extract_resume_text()
_assistant: CareerAssistant | None = None
if _resume_text and get_env("OPENAI_API_KEY"):
    _assistant = CareerAssistant(_config, _resume_text)

app = FastAPI(title="Career Conversation API", version="1.0.0")

_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000").strip()
_cors_list = [o.strip() for o in _origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_list or ["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=32000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1)


class ChatResponse(BaseModel):
    reply: str


class AppConfigResponse(BaseModel):
    title: str
    examples: list[str]
    ready: bool
    initial_messages: list[ChatMessage]


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/config", response_model=AppConfigResponse)
def get_app_config() -> AppConfigResponse:
    starter = initial_history()
    return AppConfigResponse(
        title=_config.title,
        examples=list(EXAMPLE_QUESTIONS),
        ready=_assistant is not None,
        initial_messages=[ChatMessage(role=m["role"], content=m["content"]) for m in starter],
    )


@app.post("/api/chat", response_model=ChatResponse)
def chat(body: ChatRequest) -> ChatResponse:
    if _assistant is None:
        raise HTTPException(
            status_code=503,
            detail=(
                "Assistant not configured: set OPENAI_API_KEY and place resume at "
                "assets/resume.txt or assets/resume.pdf, then restart the API."
            ),
        )
    history = [m.model_dump() for m in body.messages]
    last = history[-1]
    if last.get("role") != "user":
        raise HTTPException(status_code=400, detail="Last message must be from the user.")
    user_msg = content_to_text(last.get("content"))
    record_contact_if_present(user_msg)
    reply = _assistant.text_reply(history)
    return ChatResponse(reply=reply)
