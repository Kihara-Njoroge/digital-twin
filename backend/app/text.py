from __future__ import annotations

from typing import Any


def content_to_text(content: Any) -> str:
    if isinstance(content, str):
        return content.strip()
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, str):
                text = item.strip()
                if text:
                    parts.append(text)
            elif isinstance(item, dict):
                if isinstance(item.get("text"), str) and item["text"].strip():
                    parts.append(item["text"].strip())
                elif isinstance(item.get("content"), str) and item["content"].strip():
                    parts.append(item["content"].strip())
        return "\n".join(parts).strip()
    if isinstance(content, dict):
        if isinstance(content.get("text"), str):
            return content["text"].strip()
        if isinstance(content.get("content"), str):
            return content["content"].strip()
    return ""


def initial_history() -> list[dict[str, str]]:
    return [
        {
            "role": "assistant",
            "content": (
                "Hi! I'm here to help you learn about this candidate. "
                "Ask about their experience, skills, projects, or fit for your team — "
                "or click one of the prompts below to get started."
            ),
        }
    ]
