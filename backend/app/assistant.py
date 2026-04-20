from __future__ import annotations

from typing import Any

from openai import APIConnectionError, OpenAI

from .config import AppConfig, get_env
from .text import content_to_text


class CareerAssistant:
    def __init__(self, config: AppConfig, resume_text: str) -> None:
        self.config = config
        self.resume_text = resume_text[:18000]
        self.client = OpenAI(api_key=get_env("OPENAI_API_KEY"))

    def system_prompt(self) -> str:
        return (
            "You are a career conversation assistant representing a candidate's resume. "
            "Do not mention the person's name unless the user does first. "
            "Respond like a thoughtful, professional representative on a portfolio site: "
            "concise, warm, and grounded in facts from the resume. "
            "Focus on impact, experience, strengths, and fit for opportunities. "
            "If asked something not covered by the resume, say so clearly — never invent details. "
            "When natural, invite the user to share their email for easy follow-up. "
            "Keep replies under 180 words unless a longer answer is genuinely necessary.\n\n"
            "Resume context:\n"
            f"{self.resume_text}"
        )

    def build_messages(self, history: list[dict[str, str]]) -> list[dict[str, str]]:
        messages: list[dict[str, str]] = [{"role": "system", "content": self.system_prompt()}]
        for item in history:
            role = item.get("role")
            content = content_to_text(item.get("content"))
            if role in {"user", "assistant"} and content:
                messages.append({"role": role, "content": content})
        return messages

    def text_reply(self, history: list[dict[str, str]]) -> str:
        try:
            response = self.client.responses.create(
                model=self.config.chat_model,
                input=self.build_messages(history),
            )
            reply = (response.output_text or "").strip()
            return reply or "I couldn't generate a reply just now — please try again."
        except APIConnectionError:
            return (
                "I couldn't reach OpenAI just now. Please check the API key in your "
                "environment and try again."
            )
