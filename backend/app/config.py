from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass
class AppConfig:
    title: str = os.getenv("APP_TITLE", "Career Chat").strip()
    chat_model: str = os.getenv("OPENAI_CHAT_MODEL", "gpt-4.1-mini").strip()


def get_env(name: str) -> str:
    return os.getenv(name, "").strip()
