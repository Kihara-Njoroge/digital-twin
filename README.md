# Career Chat

A career Q&A experience: **FastAPI** serves the OpenAI-backed chat API, and **Next.js** provides the UI. Resume text is read from `assets/resume.txt` or extracted from `assets/resume.pdf`.

## Layout

- `backend/app/` — FastAPI app (`/api/config`, `/api/chat`, `/api/health`)
- `frontend/` — Next.js (App Router) UI
- `assets/resume.txt` — primary resume context (or use `assets/resume.pdf`)
- `data/contact_requests.jsonl` — appended when a message contains an email address

## Setup

### Environment

Create a `.env` file in the **repository root** (the API loads it from there):

```env
OPENAI_API_KEY=your_api_key_here
OPENAI_CHAT_MODEL=gpt-4.1-mini
APP_TITLE=Career Chat
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

### Backend

```bash
pip install -r requirements.txt
```

From the repo root, start the API (interactive docs at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)):

```bash
uvicorn app.main:app --reload --app-dir backend --host 0.0.0.0 --port 8000
```

Alternatively, from `backend/`:

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Set `NEXT_PUBLIC_API_URL` in `frontend/.env.local` to match the API (default `http://127.0.0.1:8000`).

Open [http://localhost:3000](http://localhost:3000) with the API running.

## Notes

- Put your resume at `assets/resume.txt` (or `assets/resume.pdf`).
- If the API is not configured (`OPENAI_API_KEY` or resume missing), the UI shows setup guidance; `POST /api/chat` returns `503`.
