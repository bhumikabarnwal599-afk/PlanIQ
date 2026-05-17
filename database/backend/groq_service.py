"""
groq_service.py
LLM integration (Step 3) — uses Groq's hosted Llama models.
"""

import os, json, re
from dotenv import load_dotenv
from groq import AsyncGroq

load_dotenv()

api_key = os.getenv("GROQ_API_KEY")
if not api_key:
    raise ValueError("API key not found! Check .env file (GROQ_API_KEY)")

client = AsyncGroq(api_key=api_key)
MODEL = "llama-3.3-70b-versatile"


def _strip_fences(raw: str) -> str:
    raw = raw.strip()
    raw = re.sub(r"^```(?:json)?", "", raw).strip()
    raw = re.sub(r"```$", "", raw).strip()
    return raw


def _fallback_plan(goal: str, days: int) -> dict:
    return {
        "planTitle": goal,
        "totalDays": days,
        "dailyHours": 2,
        "days": [
            {
                "dayNumber": i + 1,
                "title": f"Day {i + 1} Study Session",
                "tasks": [
                    "Read textbook chapter",
                    "Watch video lecture",
                    "Solve practice problems",
                    "Write summary notes",
                ],
            }
            for i in range(days)
        ],
    }


# ------------------ STUDY PLAN ------------------
async def generate_study_plan(goal: str, days: int, subject: str) -> dict:
    system = (
        "You are a study planner AI. Respond ONLY with valid JSON. No markdown, no prose. "
        'Use this structure exactly: {"planTitle":"string","totalDays":number,'
        '"dailyHours":number,"days":[{"dayNumber":1,"title":"string","tasks":["task1","task2"]}]}'
    )
    user = f'Create a {days}-day study plan for: "{goal}". Subject: {subject}.'

    try:
        response = await client.chat.completions.create(
            model=MODEL,
            max_tokens=2000,
            temperature=0.7,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
        )
        raw = _strip_fences(response.choices[0].message.content or "")
        return json.loads(raw)
    except Exception as e:
        print("PLAN ERROR:", e)
        return _fallback_plan(goal, days)


# ------------------ CHAT ------------------
async def chat_with_assistant(message: str, plan: dict | None = None) -> str:
    context = f" The user's current study plan is: {json.dumps(plan)}." if plan else ""
    system = (
        "You are a helpful study assistant. Answer in 2-4 sentences. "
        "Be practical and motivating." + context
    )

    try:
        response = await client.chat.completions.create(
            model=MODEL,
            max_tokens=300,
            temperature=0.7,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": message},
            ],
        )
        return (response.choices[0].message.content or "").strip()
    except Exception as e:
        print("CHAT ERROR:", e)
        return "Sorry, I couldn't reach the AI right now. Please try again."