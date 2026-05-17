"""
database.py
Simple JSON file-based database (Step 6).
Can be swapped for MongoDB/Firebase by replacing these methods.
"""

import json, os, uuid
from datetime import datetime
from pathlib import Path

DB_PATH = Path(__file__).parent.parent / "database" / "data.json"


def _load() -> dict:
    if not DB_PATH.exists():
        DB_PATH.parent.mkdir(parents=True, exist_ok=True)
        return {"plans": {}, "task_statuses": {}, "reminders": {}}
    with open(DB_PATH) as f:
        return json.load(f)


def _save(data: dict):
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(DB_PATH, "w") as f:
        json.dump(data, f, indent=2)


class Database:
    def save_plan(self, plan: dict) -> str:
        data = _load()
        plan_id = str(uuid.uuid4())[:8]
        plan["id"] = plan_id
        plan["current_day"] = 1
        plan["created_at"] = datetime.now().isoformat()
        data["plans"][plan_id] = plan
        data["task_statuses"][plan_id] = {}
        data["reminders"][plan_id] = self._default_reminders()
        _save(data)
        return plan_id

    def save_plan_full(self, plan_id: str, plan: dict):
        data = _load()
        data["plans"][plan_id] = plan
        _save(data)

    def get_plan(self, plan_id: str) -> dict | None:
        return _load()["plans"].get(plan_id)

    def list_plans(self) -> list:
        return list(_load()["plans"].values())

    def update_task_status(self, plan_id: str, day: int, task_idx: int, completed: bool):
        data = _load()
        key = f"{day}-{task_idx}"
        if plan_id not in data["task_statuses"]:
            data["task_statuses"][plan_id] = {}
        data["task_statuses"][plan_id][key] = completed
        _save(data)

    def get_task_statuses(self, plan_id: str) -> dict:
        return _load()["task_statuses"].get(plan_id, {})

    def update_current_day(self, plan_id: str, day: int):
        data = _load()
        if plan_id in data["plans"]:
            data["plans"][plan_id]["current_day"] = day
            _save(data)

    def get_reminders(self, plan_id: str) -> list:
        return _load()["reminders"].get(plan_id, [])

    def add_reminder(self, plan_id: str, reminder: dict) -> dict:
        data = _load()
        reminder["id"] = str(uuid.uuid4())[:8]
        reminder["fired"] = False
        if plan_id not in data["reminders"]:
            data["reminders"][plan_id] = []
        data["reminders"][plan_id].append(reminder)
        _save(data)
        return reminder

    def delete_reminder(self, plan_id: str, reminder_id: str):
        data = _load()
        if plan_id in data["reminders"]:
            data["reminders"][plan_id] = [
                r for r in data["reminders"][plan_id] if r.get("id") != reminder_id
            ]
            _save(data)

    def _default_reminders(self) -> list:
        return [
            {"id": "r1", "label": "Morning Study Session", "time": "08:00", "icon": "🌅", "fired": False},
            {"id": "r2", "label": "Review Yesterday's Notes", "time": "09:00", "icon": "📝", "fired": False},
            {"id": "r3", "label": "Evening Practice", "time": "18:00", "icon": "🌆", "fired": False},
            {"id": "r4", "label": "Daily Quiz Time", "time": "20:00", "icon": "🧠", "fired": False},
        ]


db = Database()
