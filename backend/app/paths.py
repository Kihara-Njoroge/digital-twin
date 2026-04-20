from __future__ import annotations

from pathlib import Path

# backend/app/*.py → repo root
REPO_ROOT = Path(__file__).resolve().parent.parent.parent
ASSETS_DIR = REPO_ROOT / "assets"
DATA_DIR = REPO_ROOT / "data"
RESUME_TEXT_PATH = ASSETS_DIR / "resume.txt"
RESUME_PDF_PATH = ASSETS_DIR / "resume.pdf"
