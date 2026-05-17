// Backend API client. Vite proxies /api/* → http://127.0.0.1:8000/* (see vite.config.js)
const BASE = "/api"

const request = async (path, { method = "GET", body } = {}) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`
    try { detail = (await res.json()).detail || detail } catch {}
    throw new Error(detail)
  }
  return res.json()
}

// ------------------ PLAN ------------------
export const createGoal = (goal, subject, days) =>
  request("/goal", { method: "POST", body: { goal, subject, days } })

export const getPlan = (planId) => request(`/plan/${planId}`)

export const listPlans = () => request("/plans")

// ------------------ TASKS ------------------
export const updateTask = (planId, day, task_index, completed) =>
  request(`/plan/${planId}/task`, {
    method: "POST",
    body: { day, task_index, completed },
  })

export const getTasks = (planId) => request(`/plan/${planId}/tasks`)

export const getTodayTasks = (planId) => request(`/plan/${planId}/today`)

export const advanceDay = (planId) =>
  request(`/plan/${planId}/advance`, { method: "POST" })

// ------------------ PROGRESS / RESCHEDULE ------------------
export const getProgress = (planId) => request(`/plan/${planId}/progress`)

export const autoReschedule = (planId) =>
  request(`/plan/${planId}/reschedule`, { method: "POST" })

// ------------------ REMINDERS ------------------
export const getReminders = (planId) => request(`/plan/${planId}/reminders`)

export const addReminder = (planId, label, time, icon) =>
  request(`/plan/${planId}/reminders`, {
    method: "POST",
    body: { label, time, icon },
  })

export const deleteReminder = (planId, remId) =>
  request(`/plan/${planId}/reminders/${remId}`, { method: "DELETE" })

// ------------------ CHAT ------------------
export const sendChat = (message, planId = null) =>
  request("/chat", { method: "POST", body: { message, plan_id: planId } })