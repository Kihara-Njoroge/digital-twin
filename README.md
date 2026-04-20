# Career Chat

A career Q&A experience: **FastAPI** serves the OpenAI-backed chat API, and **Next.js** provides the UI. Resume text is read from `assets/resume.txt` or extracted from `assets/resume.pdf`.

## Layout

- `backend/app/` — FastAPI app (`/api/config`, `/api/chat`, `/api/health`)
- `frontend/` — Next.js (App Router) UI
- `Dockerfile` — container image for the API (used by App Runner / ECR)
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

Set `NEXT_PUBLIC_API_URL` in `frontend/.env.local` to match the API (default `http://127.0.0.1:8000`). In production this is usually your **App Runner** HTTPS URL.

Open [http://localhost:3000](http://localhost:3000) with the API running.

## Deploy API (App Runner + ECR)

The API runs as a **container** on [AWS App Runner](https://docs.aws.amazon.com/apprunner/latest/dg/what-is-apprunner.html): build from the repo [`Dockerfile`](Dockerfile), push to **Amazon ECR**, and let App Runner pull that image.

**GitHub Actions:** [`.github/workflows/deploy-backend-apprunner.yml`](.github/workflows/deploy-backend-apprunner.yml) builds the image, pushes `latest` and a tag for the current commit SHA, then calls **`apprunner start-deployment`** so the service pulls the new image. Your App Runner source must be the **same ECR repository** (image configured as `…/your-repo:latest`).

**App Runner console (or IaC):**

- **Port:** `8000`
- **Health check path:** `/api/health`
- **Environment variables** (mark secrets appropriately): `OPENAI_API_KEY`, `OPENAI_CHAT_MODEL`, `APP_TITLE`, `CORS_ORIGINS` (include your CloudFront or custom site origin, e.g. `https://dxxxx.cloudfront.net`), and optionally `CORS_ORIGINS` with the App Runner default URL if you need it for testing.

Resume files are **baked into the image** from `assets/` at build time. Change resume → merge and redeploy (or rebuild image).

**Repository secrets for this workflow**

| Secret | Purpose |
|--------|---------|
| `AWS_ROLE_ARN` | OIDC role for the workflow |
| `AWS_REGION` | Region for ECR and App Runner |
| `ECR_REPOSITORY` | ECR repository **name** only (e.g. `career-conversation-api`) |
| `APP_RUNNER_SERVICE_ARN` | Full ARN of the App Runner service |

The role needs permission to push to that ECR repository and to call `apprunner:StartDeployment` on the service. You can reuse the same `AWS_ROLE_ARN` as the frontend workflow if you attach both ECR/App Runner and S3/CloudFront policies, or use [GitHub Environments](https://docs.github.com/en/actions/deployment/targeting-different-environments-using-environments-in-github-actions) with different roles per environment.

## Deploy frontend (S3 + CloudFront)

The UI is a **static export** (`next build` writes `frontend/out/`). Workflow: [`.github/workflows/deploy-frontend-cloudfront.yml`](.github/workflows/deploy-frontend-cloudfront.yml).

**AWS (outline):** S3 bucket for site root, CloudFront distribution with origin access to that bucket, default root object `index.html`. Point **Origin domain** at the bucket website endpoint or REST endpoint per your OAC/OAI setup.

**GitHub OIDC:** Create an IAM role trusted by `token.actions.githubusercontent.com` (subjects: this repo, e.g. `repo:OWNER/REPO:ref:refs/heads/main`). Attach a policy allowing `s3:PutObject`, `s3:DeleteObject`, `s3:ListBucket` on the bucket and `cloudfront:CreateInvalidation` on the distribution ARN.

**Repository settings**

| Type    | Name                    | Purpose                                      |
|---------|-------------------------|----------------------------------------------|
| Secret  | `AWS_ROLE_ARN`          | IAM role ARN for `configure-aws-credentials` |
| Secret  | `AWS_REGION`            | e.g. `us-east-1`                             |
| Secret  | `S3_BUCKET`             | Bucket name (no `s3://` prefix)              |
| Secret  | `CLOUDFRONT_DISTRIBUTION_ID` | Distribution ID (`E123…`)             |
| Variable| `NEXT_PUBLIC_API_URL`   | **Required for deploy.** Public API base URL (no trailing slash), e.g. your **App Runner** default URL. If this is empty, the built site calls an invalid URL and the UI shows a blank “API at …” error. |

Ensure **CORS** on the API (`CORS_ORIGINS` in App Runner) allows your CloudFront (or custom) site origin (e.g. `https://dxxxx.cloudfront.net`).

Triggers: push to `main` changing `frontend/**` or the workflow file, and **workflow_dispatch**.

## Notes

- Put your resume at `assets/resume.txt` (or `assets/resume.pdf`).
- If the API is not configured (`OPENAI_API_KEY` or resume missing), the UI shows setup guidance; `POST /api/chat` returns `503`.
