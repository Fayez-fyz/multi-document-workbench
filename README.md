# Multi-Document Intelligence Workbench

A full-stack TypeScript application for uploading multiple documents (**PDF**, **TXT**, **CSV**), extracting text independently per document, and running grounded multi-document AI analysis using **LangChain** with **Google Gemini** or **Groq**, backed by **PostgreSQL** and **Prisma ORM**.

---

## Project Structure

```text
multi-document-workbench/
├── frontend/                  # React + Vite + TypeScript + Tailwind CSS dashboard
├── backend/                   # Express + TypeScript + Prisma + LangChain REST API
└── README.md
```

---

## Prerequisites

- **Node.js** `>= 20.x` and **npm** `>= 10.x`
- **PostgreSQL** `>= 14.x`
- An API key for either:
  - **Google Gemini** (`GEMINI_API_KEY`)
  - **Groq** (`GROQ_API_KEY`)

---

## 1. PostgreSQL Setup

Create a PostgreSQL database (for example `multi_doc_workbench`):

```bash
# Start PostgreSQL service if needed (Ubuntu / WSL)
sudo service postgresql start

# Create database
psql -U postgres -c "CREATE DATABASE multi_doc_workbench;"
```

*(If your PostgreSQL user or password differs, update `DATABASE_URL` in `backend/.env` accordingly.)*

---

## 2. Backend Setup & Environment Configuration

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env`:

```env
PORT=4000
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173

DATABASE_URL="postgresql://postgres:postgres@localhost:5432/multi_doc_workbench?schema=public"

# Switch between "gemini" and "groq"
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
GROQ_API_KEY=
GROQ_MODEL=llama-3.3-70b-versatile

MAX_FILE_SIZE_MB=10
MAX_FILES_PER_UPLOAD=10
```

### Gemini & Groq API Key Setup

- **Google Gemini**: Generate a key in Google AI Studio, set `AI_PROVIDER=gemini`, and paste the key into `GEMINI_API_KEY`.
- **Groq**: Generate a key in the Groq Console, set `AI_PROVIDER=groq`, and paste the key into `GROQ_API_KEY`.

Restart the backend server whenever you change `AI_PROVIDER` or API keys.

---

## 3. Prisma Migration Commands

Generate the Prisma Client and apply the PostgreSQL schema migration:

```bash
cd backend
npx prisma generate
npx prisma migrate deploy
```

*(If you modify `prisma/schema.prisma` during development, use `npx prisma migrate dev --name <change_name>`.)*

---

## 4. Frontend Setup & Environment Configuration

```bash
cd frontend
npm install
cp .env.example .env
```

`frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:4000/api
```

---

## 5. Starting Backend and Frontend

Open two terminals:

**Terminal 1 — Backend API (`http://localhost:4000`)**
```bash
cd backend
npm run dev
```

**Terminal 2 — Frontend Dashboard (`http://localhost:5173`)**
```bash
cd frontend
npm run dev
```

To type-check or create production builds:

```bash
# Backend
cd backend
npm run typecheck
npm run build

# Frontend
cd frontend
npm run typecheck
npm run build
```

---

## 6. REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Checks PostgreSQL connectivity and active AI provider configuration. |
| `POST` | `/api/documents/upload` | Accepts `multipart/form-data` (`files` field) for PDF, TXT, and CSV files; extracts text independently and stores metadata + text in PostgreSQL. |
| `GET` | `/api/documents` | Lists uploaded documents with file metadata and processing status. |
| `DELETE` | `/api/documents/:id` | Deletes an uploaded document by ID. |
| `POST` | `/api/analysis` | Runs the LangChain multi-document chunking, independent extraction, cross-document comparison, and Zod validation pipeline. Body: `{ "documentIds": string[], "instruction": string }`. |
| `GET` | `/api/analysis` | Lists saved analysis records (most recent first). |
| `GET` | `/api/analysis/:id` | Retrieves a single saved analysis record by ID. |

---

## 7. Security & Grounding Notes

- API keys are kept strictly on the backend and are never exposed to the frontend or logged.
- Uploaded filenames are sanitized to prevent path traversal, and files are validated by both extension and MIME type (plus PDF header signature and binary checks).
- Use **synthetic documents only**; do not upload sensitive customer or production PII.
- Every finding in the AI response is validated against a strict Zod schema and checked against the uploaded `documentId` set. Missing information is tracked separately from confirmed discrepancies.
