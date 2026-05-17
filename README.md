# 🎯 PlanIQ — Agentic AI Study Planner

A full-stack AI-powered study planner with auto-rescheduling, reminders, progress tracking, and a built-in AI assistant.

**Stack:** FastAPI · React + Vite · Groq Llama 3.3 70B · JSON file DB

---

## 📁 Project Structure

```
THINKSHIELD---CC3H-157/
├── backend/                 ← FastAPI (Python 3.11+)
│   ├── main.py              ← 13 REST routes + CORS
│   ├── groq_service.py      ← Groq AI integration (llama-3.3-70b-versatile)
│   ├── database.py          ← JSON file DB
│   ├── requirements.txt
│   ├── .env.example         ← copy to .env and add your GROQ_API_KEY
│   └── .env                 ← gitignored (your real key lives here)
│
├── frontend/                ← React 18 + Vite
│   ├── src/
│   │   ├── App.jsx          ← main app + all tab components
│   │   ├── App.css
│   │   ├── api.js           ← backend client (uses Vite proxy)
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js       ← proxies /api → http://127.0.0.1:8000
│
├── database/
│   └── data.json            ← auto-created on first run (gitignored)
│
├── .gitignore
└── README.md
```

---

## ⚡ Quick Start (macOS / Linux)

### 1. Backend

```bash
cd backend
python -m venv ../.venv
source ../.venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# then edit .env and set: GROQ_API_KEY=gsk_...

uvicorn main:app --reload --reload-include "*.env"
# → http://localhost:8000   ·   Swagger UI at /docs
```

### 2. Frontend (second terminal)

```bash
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

Open **http://localhost:3000** and generate your first plan.

> The `--reload-include "*.env"` flag makes uvicorn hot-reload when you edit `.env` (e.g. after rotating `GROQ_API_KEY`). Without it, only `*.py` changes trigger a reload.

---

## 🪟 Windows Setup (PowerShell)

### 1. Create and activate a virtual environment

```powershell
cd backend
py -m venv ..\.venv
..\.venv\Scripts\Activate.ps1
# If activation is blocked, run once:
#   Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

### 2. Install backend dependencies

```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### 3. Set your API key

```powershell
copy .env.example .env
notepad .env   # paste GROQ_API_KEY=gsk_... then save & close
```

### 4. Start the backend (keep this terminal open)

```powershell
uvicorn main:app --reload --reload-include "*.env"
# → http://localhost:8000   ·   Swagger UI at /docs
```

### 5. In a **second** PowerShell window, start the frontend

```powershell
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

Open **http://localhost:3000** and generate a plan.
---

## 🔑 Getting a Groq API Key

1. Go to <https://console.groq.com/keys>
2. Sign up / log in (free, no credit card required)
3. Click **Create API Key**, name it `studyagent-local`, and copy the `gsk_...` value
4. Paste it into `backend/.env`:

   ```
   GROQ_API_KEY=gsk_your_key_here
   ```

5. Save the file. With `--reload-include "*.env"`, the backend restarts automatically.

> ⚠️ Never commit `.env`. It is gitignored. If you accidentally leak a key, Groq's secret scanner will revoke it within minutes.

---

## 🗺️ API Endpoints

| Method   | Route                          | Description                          |
| -------- | ------------------------------ | ------------------------------------ |
| `POST`   | `/goal`                        | Generate AI study plan from a goal   |
| `GET`    | `/plan/{id}`                   | Get one plan by ID                   |
| `GET`    | `/plans`                       | List all plans                       |
| `POST`   | `/plan/{id}/task`              | Mark task complete / incomplete      |
| `GET`    | `/plan/{id}/tasks`             | Get all task statuses                |
| `GET`    | `/plan/{id}/today`             | Today's tasks                        |
| `POST`   | `/plan/{id}/advance`           | Move to next day                     |
| `GET`    | `/plan/{id}/progress`          | Progress stats                       |
| `POST`   | `/plan/{id}/reschedule`        | 🔥 Auto-reschedule missed tasks      |
| `GET`    | `/plan/{id}/reminders`         | Get reminders                        |
| `POST`   | `/plan/{id}/reminders`         | Add reminder                         |
| `DELETE` | `/plan/{id}/reminders/{rid}`   | Remove reminder                      |
| `POST`   | `/chat`                        | AI assistant chat                    |

Browse the live, interactive docs at **http://localhost:8000/docs**.

---

## ✨ Features

| #    | Feature             | Implementation                              |
| ---- | ------------------- | ------------------------------------------- |
| 1–2  | Project setup       | FastAPI + React + Vite                      |
| 3    | Goal → AI plan      | Groq `llama-3.3-70b-versatile`              |
| 4    | Task manager        | CRUD via REST API + JSON DB                 |
| 5    | Reminder system     | Time-based, fires in-browser                |
| 6    | Database            | JSON file DB (easily swappable for MongoDB) |
| 7    | Frontend            | React 18 + modern dark UI                   |
| 8    | Progress tracking   | Per-day and overall stats                   |
| 9    | 🔥 Auto-reschedule  | Agentic: detects & moves missed tasks       |
| 10   | AI assistant        | Chat with Groq Llama about your plan        |

---

## 🛠️ Tech Stack

- **Backend:** Python 3.11+, FastAPI, Uvicorn, Groq SDK, Pydantic, python-dotenv
- **Frontend:** React 18, Vite, native `fetch`
- **AI:** Groq Llama 3.3 70B (`llama-3.3-70b-versatile`)
- **Database:** JSON file (easily swappable)

---

## 🩺 Troubleshooting

| Symptom                                                            | Cause / Fix                                                                                                                                                  |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Plans always show generic tasks ("Read textbook chapter…")         | Groq returned an error → fallback template kicked in. Check the backend terminal for `PLAN ERROR: …`. Usually means `GROQ_API_KEY` is missing or revoked.    |
| `401 Invalid API Key` in backend logs                              | Rotate the key at <https://console.groq.com/keys>, update `backend/.env`, save. Server hot-reloads if started with `--reload-include "*.env"`.               |
| `ModuleNotFoundError: No module named 'groq_service'`              | You're running uvicorn from the wrong directory. `cd backend` first.                                                                                         |
| Frontend shows network errors                                      | Backend isn't running, or not on port 8000. Check `http://localhost:8000/` returns `{"name":"StudyAgent API",...}`.                                          |
| `.env` changes not picked up                                       | Backend was started without `--reload-include "*.env"`. Stop with Ctrl+C and restart with the full command.                                                  |

---

## 📦 Production Notes

This README documents the **local development** setup. Before deploying:

- The JSON file DB is **not** suitable for multi-user or multi-instance deployments — swap to MongoDB Atlas or Postgres.
- Tighten `CORSMiddleware` `allow_origins` in `backend/main.py` from `["*"]` to your frontend's deployed domain.
- The frontend's `api.js` uses the Vite dev proxy. For deployment, introduce a `VITE_API_BASE_URL` env var and update `api.js` to use it.
