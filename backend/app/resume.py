from __future__ import annotations

from pypdf import PdfReader

from .paths import RESUME_PDF_PATH, RESUME_TEXT_PATH


def extract_resume_text() -> str:
    if RESUME_TEXT_PATH.exists():
        return RESUME_TEXT_PATH.read_text(encoding="utf-8").strip()
    if not RESUME_PDF_PATH.exists():
        return ""
    reader = PdfReader(str(RESUME_PDF_PATH))
    chunks: list[str] = []
    for page in reader.pages:
        text = page.extract_text() or ""
        cleaned = " ".join(text.split())
        if cleaned:
            chunks.append(cleaned)
    return "\n\n".join(chunks)
