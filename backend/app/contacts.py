from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from .paths import DATA_DIR
from .text import content_to_text

EMAIL_PATTERN = re.compile(r"([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)")


def ensure_data_dir() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)


def append_jsonl(path: Path, payload: dict[str, Any]) -> None:
    ensure_data_dir()
    with path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(payload, ensure_ascii=True) + "\n")


def detect_email(message: str) -> str | None:
    match = EMAIL_PATTERN.search(message)
    return match.group(1) if match else None


def record_contact_if_present(message: str) -> None:
    message = content_to_text(message)
    email = detect_email(message)
    if not email:
        return
    append_jsonl(
        DATA_DIR / "contact_requests.jsonl",
        {"email": email, "source": "api_chat", "message": message},
    )
