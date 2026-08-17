# SmartAdmin AI

**From Documents to Decisions in Seconds.**

An intelligent school administration platform: documents go in, AI extracts
structured data, a human verifies it, a deterministic constraint engine
detects operational conflicts and ranks substitute recommendations, and one
click resolves them — live, in the timetable and the dashboard.

```
Document → OCR → AI Extraction → Confidence Check → Human Verification
→ Firestore Update → Conflict Detection → Constraint-Based Scheduling
→ Smart Recommendation → Admin Approval → Timetable Update → Dashboard Refresh
```

This is a real two-service application — React/Vite frontend talking to a
FastAPI backend over HTTP, backend talking to Firebase (or a local dev
fallback with an identical interface). Nothing is a `setTimeout` fake; every
button that mutates state calls a real endpoint that really mutates the
datastore.

---

## Project structure

```
smartadmin-ai/
├── frontend/           React + Vite + Tailwind + React Router + Axios
│   └── src/
│       ├── components/ Reusable UI: Sidebar, Topbar, ConflictCard, Copilot…
│       ├── pages/       One file per route (Dashboard, Review, Timetable…)
│       ├── layouts/     AppLayout (sidebar + topbar + outlet)
│       ├── services/    Axios calls to the FastAPI backend, one file per domain
│       ├── hooks/       useDashboardData, etc.
│       ├── context/     AuthContext (Firebase Auth), ToastContext
│       └── firebase/    Firebase Auth client config
├── backend/             FastAPI
│   └── app/
│       ├── api/         Route handlers (documents, conflicts, recommendations…)
│       ├── services/    Business logic + Firestore access, one file per domain
│       ├── engine/      scheduler.py (constraints) + conflict_detector.py
│       ├── firebase/    store.py (Firestore / local-JSON abstraction) + seed data
│       ├── models/      Typed shape reference for each Firestore collection
│       ├── schemas/     Pydantic request/response models
│       └── utils/       Auth dependency
├── sample_documents/    Plain-text stand-ins for scanned leave/admission/etc docs
└── README.md            You are here
```

## Quick start (zero configuration — runs locally in under 2 minutes)

The whole point of the fallback architecture below is that you can run this
**right now**, with no Firebase project and no LLM API key, and the full
demo scenario works end-to-end against a real local datastore.

### 1. Backend

```bash
cd backend
python3 -m venv venv && source venv/bin/activate   # optional but recommended
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Visit `http://localhost:8000/api/health` — you should see
`"datastore": "local_json_dev_store"`. The store auto-seeds itself on first
run with the exact starting state from the demo script: **3 teachers absent,
2 active conflicts, 4 documents awaiting review**.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env    # defaults to http://localhost:8000 — fine as-is
npm run dev
```

Visit `http://localhost:5173`. No Firebase project configured → the login
screen runs in **dev-auth mode**: any non-empty email/password signs you in
locally (see "Auth modes" below).

### 3. Run the demo

1. Log in.
2. Dashboard shows 3 absent / 2 conflicts / 4 to-review — computed live from
   the backend, not hardcoded.
3. Click **Upload Document** → choose "Leave Application" → upload
   `sample_documents/Ravi_Kumar_Leave.txt`.
4. Watch the real Upload → OCR → AI Extraction → Confidence Check stages,
   then land in the Review Queue with genuinely extracted fields.
5. Click **Verify & Save** — this is the moment the conflict engine runs:
   Ravi Kumar is marked absent, his timetable slots are found, and a new
   conflict + ranked recommendation are created server-side.
6. Go to **Conflicts** or **Recommendations** — see Priya Sharma ranked #1
   with a transparent, rule-based match score and reasons.
7. Click **Approve Resolution** — Firestore (or the local store) is updated:
   the timetable slots are reassigned, the conflict flips to resolved, an
   approval record and two activity-log entries are created.
8. Go to **Timetable** — the affected periods now show Priya Sharma,
   marked "Resolved".
9. Go back to **Dashboard** — Active Conflicts has dropped by one, Resolved
   Today has gone up. All live.

---

## Going from local dev to a real deployment

Every external integration in this codebase follows the same pattern: a
service module exposes one clean function, tries the real provider first,
and only falls back to a clearly-labelled dev implementation if the real one
isn't configured. Nothing needs to be rewritten to go from local dev to
production — only environment variables change.

### Enable real Firebase (Firestore + Storage + Auth)

1. Create a Firebase project → Firestore (Native mode) + Storage.
2. Project settings → Service accounts → **Generate new private key** →
   save as `backend/firebase-service-account.json` (already gitignored).
3. In `backend/.env`:
   ```
   FIREBASE_ENABLED=true
   FIREBASE_PROJECT_ID=your-project-id
   FIREBASE_CREDENTIALS_JSON=./firebase-service-account.json
   FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
   ```
4. Project settings → General → Your apps → Web app → copy the config into
   `frontend/.env` (`VITE_FIREBASE_*`).
5. Firebase Console → Authentication → Sign-in method → enable
   **Email/Password**, then add your admin user.
6. Restart both servers. `app/firebase/store.py` will connect to Firestore
   instead of the local JSON file — every service (`document_service`,
   `conflict_service`, etc.) is written against the same interface either
   way, so no other code changes.

### Enable real OCR + LLM extraction

The extraction pipeline (`backend/app/services/extraction_service.py`, via
the shared `backend/app/services/llm_client.py`) calls the **Gemini API**
(`google-genai` SDK) when a key is present, with a strict "JSON only" system
prompt and response-shape validation before anything is stored. Get a key at
https://aistudio.google.com/app/apikey:

```
GEMINI_API_KEY=AIza...
LLM_MODEL=gemini-2.0-flash
```

For real OCR on scanned PDFs/images (rather than the plain-text dev
fallback), install both Tesseract **and** Poppler natively on the host —
these are separate system programs, not pip packages — and set:

```
OCR_PROVIDER=tesseract
```

**Windows setup** (the two most common failure points):
- Tesseract: install from https://github.com/UB-Mannheim/tesseract/wiki,
  then set `TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe` in
  `backend/.env` (or leave blank — that exact path is auto-detected).
- Poppler: pdf2image shells out to Poppler's `pdftoppm`/`pdfinfo` to turn PDF
  pages into images before OCR runs. This is the #1 cause of `"Unable to get
  page count. Is poppler installed and in PATH?"`. Download a Windows build
  from https://github.com/oschwartz10612/poppler-windows/releases, unzip it,
  and either add its `Library\bin` folder to PATH or set
  `POPPLER_PATH=C:\poppler-24.08.0\Library\bin` in `backend/.env`.

If real OCR can't process a file (Tesseract/Poppler missing, corrupt PDF,
blank page, ...), `POST /api/documents/upload` returns **HTTP 422** with a
clear `message` and `hint` — it never silently substitutes fake extracted
data. See `backend/app/services/ocr_service.py`'s `OCRProcessingError`.

When no Gemini key is configured (or a real one fails), extraction falls
back to `_heuristic_extract()` — a label-pattern parser that pulls real
values out of the real OCR text (e.g. matching `"Teacher Name: ..."`). It
never fabricates placeholder values; a field it can't find is reported as
`"Not found in document"` with low confidence instead of guessed.

The Admin Copilot (`copilot_service.py`) uses the same Gemini key via
`llm_client.py` — without it, it still answers from live application data
using deterministic intent matching (clearly flagged via `"fallback": true`
in the API response), so the feature is never non-functional, just less
flexible.

---

## Auth modes

| | Dev mode (default) | Firebase mode |
|---|---|---|
| Frontend | Any email/password signs in, session in `localStorage` | Real Firebase Authentication |
| Backend | Accepts any bearer token, maps to seeded demo admin | Verifies the Firebase ID token via `firebase_admin.auth` |
| Switch by | Leaving `VITE_FIREBASE_*` / `FIREBASE_ENABLED` unset | Setting both, per the section above |

---

## API reference

All routes are prefixed `/api`. Interactive docs at
`http://localhost:8000/docs` once the backend is running.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Datastore/LLM/OCR configuration status |
| POST | `/documents/upload` | Upload → Storage → OCR → LLM extraction → Firestore |
| GET | `/documents` | List, optional `?status=` filter |
| GET | `/documents/{id}` | Single document |
| PUT | `/documents/{id}` | Raw patch |
| POST | `/documents/{id}/verify` | Human verification (with optional field edits) → triggers conflict detection for leave docs |
| POST | `/documents/{id}/reject` | Reject |
| GET | `/conflicts` | List, optional `?status=` |
| GET | `/conflicts/{id}` | Single conflict |
| POST | `/conflicts/detect` | Manually re-scan all absent teachers |
| GET | `/conflicts/{id}/recommendations` | Ranked substitute candidates |
| POST | `/recommendations/{id}/simulate` | What-if — no mutation |
| POST | `/recommendations/{id}/approve` | Commits timetable + conflict + approval + activity |
| GET | `/timetable` | Optional `?class_name=&day=` |
| PUT | `/timetable/{id}` | Raw slot patch |
| GET | `/dashboard/summary` | All KPI counts, computed live |
| GET | `/dashboard/briefing` | Dynamic daily briefing text |
| GET | `/activity` | Audit log |
| POST | `/copilot/query` | `{ "message": "..." }` → grounded answer |
| GET | `/teachers` | Teacher roster |

## Firestore collections

`users`, `teachers`, `students`, `documents`, `extractedData`, `timetable`,
`rooms`, `conflicts`, `recommendations`, `approvals`, `activities` — see
`backend/app/models/entities.py` for the shape of each.

## The scheduling engine, briefly

`backend/app/engine/scheduler.py` ranks substitutes with **hard**
constraints (not the absent teacher, not already on leave, must be free for
every affected period, subject must match) and **soft** constraints
(workload, footprint of the change). It is a deterministic scoring function
— never an LLM call — so "why this recommendation?" always has a concrete,
reproducible answer.

## Known limitations / next steps for the team

- Room-conflict detection (double-booked classrooms) is seeded as static
  demo data; the engine currently focuses on teacher-absence conflicts —
  extending `conflict_detector.py` with a `detect_room_conflicts()` pass
  over the timetable is the natural next step.
- The local JSON dev store is single-process and not meant for concurrent
  production traffic — it exists purely so the app is runnable with zero
  cloud setup; switch `FIREBASE_ENABLED=true` before deploying.
- Firestore querying in `store.py` filters client-side after `.list()`
  rather than using compound Firestore queries — fine at hackathon scale,
  worth indexing/optimizing for a larger school.
