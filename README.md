# Aether — AI Assistant

A React + Vite frontend and Node.js + Express backend for Aether, an AI assistant platform.

## Repository layout

- `frontend/` — React application, Vite tooling, UI and browser-side encrypted chat.
- `backend/` — Express API, authentication, AI provider orchestration, approvals and SQLite persistence.
- `backend/data/` — local SQLite database files (keep local database files out of Git).

## Prerequisites

- Node.js 20 or newer (use a currently supported LTS release).
- npm.
- Git.

Check your versions:

```bash
node --version
npm --version
```

## Local setup

### 1. Backend

```bash
cd backend
npm install
```

Create your local environment file by copying the example:

PowerShell:

```powershell
Copy-Item .env.example .env
```

Git Bash:

```bash
cp .env.example .env
```

Generate two unique secrets. Put the first value in `JWT_SECRET` and the second in `AI_PROVIDER_ENCRYPTION_KEY` in `backend/.env`:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Keep `backend/.env` private. Never commit real API keys, JWT secrets, encryption keys, or database files.

Run backend tests and start the API:

```bash
npm test
npm run dev
```

The API listens on port `5000` by default. Health check: `http://localhost:5000/api/health`.

### 2. Frontend

Open a second terminal:

```bash
cd frontend
npm install
```

Optional: create `frontend/.env.local` if the API is not at the default local URL:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Build and lint checks:

```bash
npm run lint
npm run build
```

## Configuration

- Frontend API URL is centralized in `frontend/src/config/api.js`.
- Set `VITE_API_BASE_URL` to the API base URL, including the `/api` prefix.
- Backend configuration is documented in `backend/.env.example`.
- Only `VITE_*` values are exposed to browser code. Never put secrets in frontend environment variables.

## Safety notes

- Do not reset or replace an existing SQLite database as part of setup.
- Keep the Master Admin approval workflow and server-side authorization checks enabled.
- Frontend route guards are for user experience; backend authorization remains the security boundary.
- AI-generated resources must not be installed, enabled, or deployed without the Master Admin approval process.
- Review dependency changes and run tests before committing.

## Development branch

Current architecture work is being carried out on `architecture-improvement`. Do not merge it into `main` without an explicit decision and verification.

## Published knowledge retrieval quality checks

Chat retrieval uses the published knowledge base only. Assistant chat responses may include a `knowledgeSources` array with document ID, title, version, and one-based chunk references; the chat UI displays these references beneath the answer. These are source references, not a guarantee that every generated sentence is fully supported.

A Master Admin can evaluate retrieval ranking using a small labelled test set:

```http
POST /api/admin/knowledge/retrieval/evaluate
Content-Type: application/json
```

Example request body:

```json
{
  "k": 5,
  "cases": [
    {
      "query": "How do I protect SQLite backups?",
      "relevantDocumentIds": [12, 18]
    },
    {
      "query": "मास्टर अॅडमिन मंजुरी कशी देतो?",
      "relevantDocumentIds": [21]
    }
  ]
}
```

The response reports Precision@K, Recall@K, Mean Reciprocal Rank (MRR), and Hit Rate@K. Relevant document IDs must refer to Published knowledge documents. Use a labelled dataset with representative English, Marathi, Hindi, and mixed-language queries. These metrics evaluate retrieval ranking; they do not score answer faithfulness or prove that a response is free of hallucinations.

If semantic embeddings are enabled, the endpoint sends evaluation queries to the configured embedding provider. In that case, the request must also include `"confirmExternalEmbedding": true`. Without that explicit confirmation, evaluation is rejected. The endpoint is protected by Master Admin authentication and the `ai.providers.manage` permission.
