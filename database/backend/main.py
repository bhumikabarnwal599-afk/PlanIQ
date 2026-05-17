"""
main.py
FastAPI app exposing all study-planner routes (Steps 2–9).
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional

from database import db
from groq_service import generate_study_plan, chat_with_assistant

app = FastAPI(title="StudyAgent API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Request models ──────────────────────────────────────────────────────────
class GoalRequest(BaseModel):
    goal: str
    subject: str = "General"
    days: int = 7


class TaskUpdate(BaseModel):
    day: int
    task_index: int
    completed: bool


class ReminderCreate(BaseModel):
    label: str
    time: str
    icon: str = "📌"


class ChatRequest(BaseModel):
    message: str
    plan_id: Optional[str] = None


# ─── Helpers ─────────────────────────────────────────────────────────────────
def _require_plan(plan_id: str) -> dict:
    plan = db.get_plan(plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    return plan


def _compute_progress(plan: dict, statuses: dict) -> dict:
    total_tasks = sum(len(d["tasks"]) for d in plan["days"])
    done_tasks = sum(1 for v in statuses.values() if v)
    pct = round((done_tasks / total_tasks) * 100) if total_tasks else 0
    current_day = plan["current_day"]

    day_stats = []
    for d in plan["days"]:
        total = len(d["tasks"])
        done = sum(1 for i in range(total) if statuses.get(f"{d['dayNumber']}-{i}"))
        if d["dayNumber"] == current_day:
            status = "today"
        elif d["dayNumber"] < current_day:
            status = "completed" if done == total else "missed"
        else:
            status = "upcoming"
        day_stats.append({
            "day": d["dayNumber"],
            "title": d["title"],
            "total": total,
            "done": done,
            "status": status,
        })

    return {
        "total_tasks": total_tasks,
        "done_tasks": done_tasks,
        "pct": pct,
        "current_day": current_day,
        "total_days": plan["totalDays"],
        "day_stats": day_stats,
    }


# ─── Routes ──────────────────────────────────────────────────────────────────
@app.get("/")
async def root():
    return {"name": "StudyAgent API", "docs": "/docs"}


@app.post("/goal")
async def create_goal(req: GoalRequest):
    plan = await generate_study_plan(req.goal, req.days, req.subject)
    plan_id = db.save_plan(plan)
    return {"plan": db.get_plan(plan_id)}


@app.get("/plans")
async def list_plans():
    return {"plans": db.list_plans()}


@app.get("/plan/{plan_id}")
async def get_plan(plan_id: str):
    return _require_plan(plan_id)


@app.post("/plan/{plan_id}/task")
async def update_task(plan_id: str, body: TaskUpdate):
    _require_plan(plan_id)
    db.update_task_status(plan_id, body.day, body.task_index, body.completed)
    return {"message": "Task updated"}


@app.get("/plan/{plan_id}/tasks")
async def get_tasks(plan_id: str):
    _require_plan(plan_id)
    return {"tasks": db.get_task_statuses(plan_id)}


@app.get("/plan/{plan_id}/today")
async def get_today(plan_id: str):
    plan = _require_plan(plan_id)
    statuses = db.get_task_statuses(plan_id)
    today = next((d for d in plan["days"] if d["dayNumber"] == plan["current_day"]), None)
    if not today:
        return {"day": plan["current_day"], "title": "", "tasks": []}
    return {
        "day": plan["current_day"],
        "title": today["title"],
        "tasks": [
            {"task": t, "completed": bool(statuses.get(f"{plan['current_day']}-{i}"))}
            for i, t in enumerate(today["tasks"])
        ],
    }


@app.post("/plan/{plan_id}/advance")
async def advance_day(plan_id: str):
    plan = _require_plan(plan_id)
    new_day = plan["current_day"]
    if new_day < plan["totalDays"]:
        new_day += 1
        db.update_current_day(plan_id, new_day)
    return {"message": f"Advanced to Day {new_day}", "current_day": new_day}


@app.get("/plan/{plan_id}/progress")
async def get_progress(plan_id: str):
    plan = _require_plan(plan_id)
    statuses = db.get_task_statuses(plan_id)
    return _compute_progress(plan, statuses)


@app.post("/plan/{plan_id}/reschedule")
async def auto_reschedule(plan_id: str):
    plan = _require_plan(plan_id)
    statuses = db.get_task_statuses(plan_id)
    today = next((d for d in plan["days"] if d["dayNumber"] == plan["current_day"]), None)
    moved = 0
    log = []
    if today:
        for d in plan["days"]:
            if d["dayNumber"] >= plan["current_day"]:
                continue
            pending = [
                t for i, t in enumerate(d["tasks"])
                if not statuses.get(f"{d['dayNumber']}-{i}")
            ]
            if pending:
                for t in pending:
                    today["tasks"].append(f"[\u21a9 Day {d['dayNumber']}] {t}")
                log.append(f"Day {d['dayNumber']}: moved {len(pending)} task(s)")
                moved += len(pending)
        db.save_plan_full(plan_id, plan)
    return {"message": f"Rescheduled {moved} task(s)", "log": log, "moved_count": moved}


@app.get("/plan/{plan_id}/reminders")
async def get_reminders(plan_id: str):
    _require_plan(plan_id)
    return {"reminders": db.get_reminders(plan_id)}


@app.post("/plan/{plan_id}/reminders")
async def add_reminder(plan_id: str, body: ReminderCreate):
    _require_plan(plan_id)
    reminder = db.add_reminder(plan_id, body.model_dump())
    return {"reminder": reminder}


@app.delete("/plan/{plan_id}/reminders/{reminder_id}")
async def delete_reminder(plan_id: str, reminder_id: str):
    _require_plan(plan_id)
    db.delete_reminder(plan_id, reminder_id)
    return {"message": "Reminder removed"}


@app.post("/chat")
async def chat(req: ChatRequest):
    plan = db.get_plan(req.plan_id) if req.plan_id else None
    reply = await chat_with_assistant(req.message, plan)
    return {"reply": reply}
