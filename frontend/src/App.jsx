import { useState, useEffect, useCallback, useRef } from 'react'
import * as API from './api.js'
import './App.css'

// ─────────────────────────────────────────────────────────────────────────────
// APP
// ─────────────────────────────────────────────────────────────────────────────

export default function App() {
  const [tab, setTab]             = useState('home')
  const [planId, setPlanId]       = useState(null)
  const [plan, setPlan]           = useState(null)
  const [taskStatus, setTaskStatus] = useState({})
  const [reminders, setReminders] = useState([])
  const [progress, setProgress]   = useState(null)
  const [loading, setLoading]     = useState(false)
  const [toasts, setToasts]       = useState([])
  const [chatMsgs, setChatMsgs]   = useState([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const chatEndRef = useRef(null)

  // ── Toast helper ─────────────────────────────────────────────────────────
  const toast = useCallback((msg, type = 'default') => {
    const id = Date.now()
    setToasts(t => [...t, { id, msg, type }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4500)
  }, [])

  // ── Load plan data ───────────────────────────────────────────────────────
  const loadPlan = useCallback(async (id) => {
    try {
      const [p, tasks, rem, prog] = await Promise.all([
        API.getPlan(id),
        API.getTasks(id),
        API.getReminders(id),
        API.getProgress(id),
      ])
      setPlan(p)
      setTaskStatus(tasks.tasks || {})
      setReminders(rem.reminders || [])
      setProgress(prog)
    } catch (e) {
      toast('❌ Failed to load plan data', 'warn')
    }
  }, [toast])

  // Reminder ticker – fires when system time matches reminder time
  useEffect(() => {
    if (!reminders.length) return
    const interval = setInterval(() => {
      const now = new Date()
      setReminders(prev => prev.map(r => {
        if (!r.fired) {
          const [h, m] = r.time.split(':').map(Number)
          const target = new Date(); target.setHours(h, m, 0, 0)
          if (Math.abs(now - target) < 35000) {
            toast(`${r.icon} Reminder: ${r.label}`, 'info')
            return { ...r, fired: true }
          }
        }
        return r
      }))
    }, 30000)
    return () => clearInterval(interval)
  }, [reminders, toast])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMsgs])

  // ── Handlers ─────────────────────────────────────────────────────────────

  const handleGenerate = async (goal, subject, days) => {
    setLoading(true)
    try {
      const res = await API.createGoal(goal, subject, days)
      const id = res.plan.id
      setPlanId(id)
      await loadPlan(id)
      setChatMsgs([{ role: 'ai', text: `Hi! I've created your ${days}-day plan for "${goal}". Ask me anything about your schedule or topics!` }])
      toast('✅ Study plan generated!', 'default')
      setTab('plan')
    } catch (e) {
      toast('❌ Failed to generate plan. Check API key.', 'warn')
    }
    setLoading(false)
  }

  const toggleTask = async (dayNum, taskIdx) => {
    if (!planId) return
    const key = `${dayNum}-${taskIdx}`
    const newVal = !taskStatus[key]
    setTaskStatus(prev => ({ ...prev, [key]: newVal }))
    try {
      await API.updateTask(planId, dayNum, taskIdx, newVal)
      const prog = await API.getProgress(planId)
      setProgress(prog)
    } catch {
      setTaskStatus(prev => ({ ...prev, [key]: !newVal })) // rollback
    }
  }

  const handleAdvanceDay = async () => {
    if (!planId) return
    try {
      const res = await API.advanceDay(planId)
      toast(`📅 ${res.message}`, 'default')
      await loadPlan(planId)
    } catch {
      toast('❌ Could not advance day', 'warn')
    }
  }

  const handleReschedule = async () => {
    if (!planId) return
    try {
      const res = await API.autoReschedule(planId)
      toast(`🔄 ${res.message}`, 'info')
      await loadPlan(planId)
    } catch {
      toast('❌ Reschedule failed', 'warn')
    }
  }

  const handleAddReminder = async (label, time, icon) => {
    if (!planId) return
    try {
      const res = await API.addReminder(planId, label, time, icon)
      setReminders(prev => [...prev, res.reminder])
      toast(`🔔 Reminder added: ${label}`, 'info')
    } catch {
      toast('❌ Could not add reminder', 'warn')
    }
  }

  const handleDeleteReminder = async (remId) => {
    if (!planId) return
    try {
      await API.deleteReminder(planId, remId)
      setReminders(prev => prev.filter(r => r.id !== remId))
      toast('🗑 Reminder removed', 'default')
    } catch {
      toast('❌ Could not remove reminder', 'warn')
    }
  }

  const handleChat = async () => {
    if (!chatInput.trim() || chatLoading) return
    const msg = chatInput.trim()
    setChatInput('')
    setChatMsgs(prev => [...prev, { role: 'user', text: msg }])
    setChatLoading(true)
    try {
      const res = await API.sendChat(msg, planId)
      setChatMsgs(prev => [...prev, { role: 'ai', text: res.reply }])
    } catch {
      setChatMsgs(prev => [...prev, { role: 'ai', text: 'Sorry, connection error. Please try again.' }])
    }
    setChatLoading(false)
  }

  // ── Nav tabs ─────────────────────────────────────────────────────────────
  const pendingToday = plan
    ? (plan.days.find(d => d.dayNumber === plan.current_day)?.tasks || [])
        .filter((_, i) => !taskStatus[`${plan.current_day}-${i}`]).length
    : 0

  const TABS = [
    { id: 'home',      icon: '🎯', label: 'Goal Setup' },
    { id: 'plan',      icon: '📅', label: 'Study Plan',     badge: plan?.totalDays },
    { id: 'tasks',     icon: '✅', label: "Today's Tasks",  badge: pendingToday || null },
    { id: 'progress',  icon: '📊', label: 'Progress',       badge: progress ? `${progress.pct}%` : null },
    { id: 'reminders', icon: '🔔', label: 'Reminders',      badge: reminders.filter(r => !r.fired).length || null },
    { id: 'assistant', icon: '🤖', label: 'AI Assistant' },
  ]

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <div className="logo">Study<span>Agent</span></div>
        <div className={`status-pill ${plan ? 'active' : ''}`}>
          <span className="dot" />
          {plan ? `Day ${plan.current_day} of ${plan.totalDays}` : 'No active plan'}
        </div>
      </header>

      {/* Nav */}
      <nav className="nav">
        {TABS.map(t => (
          <button key={t.id} className={`nav-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.icon} {t.label}
            {t.badge != null && <span className="nav-badge">{t.badge}</span>}
          </button>
        ))}
      </nav>

      {/* Main content */}
      <main className="main">
        {tab === 'home'      && <HomeTab plan={plan} loading={loading} onGenerate={handleGenerate} progress={progress} onTabChange={setTab} onAdvance={handleAdvanceDay} />}
        {tab === 'plan'      && <PlanTab plan={plan} taskStatus={taskStatus} onToggle={toggleTask} onAdvance={handleAdvanceDay} onReschedule={handleReschedule} onTabChange={setTab} />}
        {tab === 'tasks'     && <TasksTab plan={plan} taskStatus={taskStatus} onToggle={toggleTask} onAdvance={handleAdvanceDay} onTabChange={setTab} />}
        {tab === 'progress'  && <ProgressTab plan={plan} progress={progress} taskStatus={taskStatus} onReschedule={handleReschedule} onTabChange={setTab} />}
        {tab === 'reminders' && <RemindersTab plan={plan} reminders={reminders} onAdd={handleAddReminder} onDelete={handleDeleteReminder} />}
        {tab === 'assistant' && <AssistantTab chatMsgs={chatMsgs} chatInput={chatInput} setChatInput={setChatInput} onSend={handleChat} loading={chatLoading} chatEndRef={chatEndRef} plan={plan} />}
      </main>

      {/* Toasts */}
      <div className="toast-wrap">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>{t.msg}</div>
        ))}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB COMPONENTS
// ─────────────────────────────────────────────────────────────────────────────

function HomeTab({ plan, loading, onGenerate, progress, onTabChange, onAdvance }) {
  const [goal, setGoal]       = useState('')
  const [subject, setSubject] = useState('General')
  const [days, setDays]       = useState('7')

  const subjects = ['General','Computer Science','Mathematics','Physics','Chemistry','Biology','History','English','Economics','Programming']

  return (
    <>
      <div className="hero">
        <div className="hero-tag"><span className="dot" />Agentic AI Study Planner</div>
        <h1>Study Smarter,<br />Not <em>Harder</em></h1>
        <p>Enter your goal. AI builds a day-wise plan, tracks progress, and auto-reschedules missed tasks.</p>
        <div className="goal-form">
          <input
            className="input-field"
            value={goal}
            onChange={e => setGoal(e.target.value)}
            placeholder='e.g. "Prepare for DBMS exam in 7 days"'
            onKeyDown={e => e.key === 'Enter' && goal.trim() && onGenerate(goal, subject, parseInt(days))}
          />
          <div className="form-row">
            <select className="input-field" value={subject} onChange={e => setSubject(e.target.value)}>
              {subjects.map(s => <option key={s}>{s}</option>)}
            </select>
            <select className="input-field" value={days} onChange={e => setDays(e.target.value)}>
              {[3,5,7,10,14,21,30].map(d => <option key={d} value={d}>{d} Days</option>)}
            </select>
          </div>
          <button className="btn btn-primary" onClick={() => goal.trim() && onGenerate(goal, subject, parseInt(days))} disabled={loading || !goal.trim()}>
            {loading ? '⏳ Generating Plan...' : '🚀 Generate Study Plan'}
          </button>
        </div>
      </div>

      {loading && (
        <div className="card" style={{ textAlign: 'center', padding: 48 }}>
          <div className="spinner" />
          <p className="text-dim mono" style={{ marginTop: 16 }}>AI is building your personalized study plan...</p>
        </div>
      )}

      {plan && !loading && (
        <div className="card">
          <div className="card-title">Active Plan</div>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <div style={{ fontSize: 18, fontWeight: 700 }}>{plan.planTitle}</div>
              <div className="text-dim mono">{plan.totalDays} days · {plan.dailyHours}h/day · Day {plan.current_day} active</div>
            </div>
            <div className="flex gap-2 flex-wrap">
              <button className="btn btn-ghost btn-sm" onClick={() => onTabChange('plan')}>View Plan →</button>
              <button className="btn btn-ghost btn-sm" onClick={onAdvance} disabled={plan.current_day >= plan.totalDays}>Next Day +1</button>
            </div>
          </div>
          {progress && <>
            <div className="prog-bar-wrap mt-4"><div className="prog-bar" style={{ width: `${progress.pct}%` }} /></div>
            <div className="text-dim mono" style={{ marginTop: 6 }}>{progress.pct}% complete · {progress.done_tasks}/{progress.total_tasks} tasks done</div>
          </>}
        </div>
      )}
    </>
  )
}

function PlanTab({ plan, taskStatus, onToggle, onAdvance, onReschedule, onTabChange }) {
  if (!plan) return <Empty icon="📅" title="No Plan Yet" desc="Go to Goal Setup and generate your AI-powered study plan." action={{ label: 'Create Plan →', fn: () => onTabChange('home') }} />

  const getDayStatus = (dn) => {
    if (dn === plan.current_day) return 'today'
    if (dn < plan.current_day) {
      const tasks = plan.days.find(d => d.dayNumber === dn)?.tasks || []
      return tasks.every((_, i) => taskStatus[`${dn}-${i}`]) ? 'completed' : 'missed'
    }
    return 'upcoming'
  }

  const BADGE = { today: ['badge-today','TODAY'], completed: ['badge-done','✓ DONE'], missed: ['badge-missed','MISSED'], upcoming: ['badge-upcoming','UPCOMING'] }

  return (
    <>
      <div className="plan-header">
        <div>
          <div className="section-title">{plan.planTitle}</div>
          <div className="plan-meta">
            <strong>{plan.totalDays}</strong> days · <strong>{plan.dailyHours}h</strong>/day · Day <strong>{plan.current_day}</strong> active
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="btn btn-ghost btn-sm" onClick={onAdvance} disabled={plan.current_day >= plan.totalDays}>➡ Next Day</button>
          <button className="btn btn-ghost btn-sm" onClick={onReschedule}>🔄 Auto Reschedule</button>
        </div>
      </div>
      <div className="day-grid">
        {plan.days.map(d => {
          const status = getDayStatus(d.dayNumber)
          const [badgeCls, badgeLabel] = BADGE[status]
          return (
            <div key={d.dayNumber} className={`day-card ${status}`}>
              <div className="day-header">
                <div className="day-label">
                  <div className="day-num">{d.dayNumber}</div>
                  <div className="day-title">{d.title}</div>
                </div>
                <span className={`day-badge ${badgeCls}`}>{badgeLabel}</span>
              </div>
              <div className="day-body">
                <ul className="task-list">
                  {d.tasks.map((task, i) => {
                    const done = !!taskStatus[`${d.dayNumber}-${i}`]
                    return (
                      <li key={i} className={`task-item ${done ? 'done' : ''}`} onClick={() => onToggle(d.dayNumber, i)}>
                        <div className="task-check">{done && '✓'}</div>
                        <div className="task-text">{task}</div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}

function TasksTab({ plan, taskStatus, onToggle, onAdvance, onTabChange }) {
  if (!plan) return <Empty icon="✅" title="No Tasks" desc="Generate a study plan first to see today's tasks." action={{ label: 'Create Plan →', fn: () => onTabChange('home') }} />

  const today = plan.days.find(d => d.dayNumber === plan.current_day)
  const done = today?.tasks.filter((_, i) => taskStatus[`${plan.current_day}-${i}`]).length || 0
  const total = today?.tasks.length || 0
  const pct = total ? Math.round((done / total) * 100) : 0

  return (
    <>
      <div className="flex items-center justify-between" style={{ marginBottom: 20 }}>
        <div>
          <div className="section-title">Day {plan.current_day}: {today?.title}</div>
          <div className="text-dim mono">{done}/{total} tasks complete</div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={onAdvance} disabled={plan.current_day >= plan.totalDays}>Complete Day →</button>
      </div>
      <div className="prog-bar-wrap"><div className="prog-bar" style={{ width: `${pct}%` }} /></div>
      <div style={{ height: 24 }} />
      {today ? (
        <div className="card">
          <ul className="task-list">
            {today.tasks.map((task, i) => {
              const done = !!taskStatus[`${plan.current_day}-${i}`]
              return (
                <li key={i} className={`task-item ${done ? 'done' : ''}`} onClick={() => onToggle(plan.current_day, i)} style={{ padding: '14px 18px' }}>
                  <div className="task-check" style={{ width: 24, height: 24 }}>{done && '✓'}</div>
                  <div className="task-text" style={{ fontSize: 15 }}>{task}</div>
                </li>
              )
            })}
          </ul>
        </div>
      ) : <Empty icon="🎉" title="All Days Complete!" desc="You've finished your study plan. Great work!" />}
    </>
  )
}

function ProgressTab({ plan, progress, taskStatus, onReschedule, onTabChange }) {
  if (!plan || !progress) return <Empty icon="📊" title="No Progress Yet" desc="Start a study plan to track your progress." action={{ label: 'Create Plan →', fn: () => onTabChange('home') }} />

  const missedDays = progress.day_stats.filter(d => d.status === 'missed').length

  return (
    <>
      <div className="section-title">Progress Dashboard</div>
      <div className="stats-grid">
        {[
          { label: 'Overall', val: `${progress.pct}%`, cls: 'yellow' },
          { label: 'Tasks Done', val: progress.done_tasks, cls: 'green' },
          { label: 'Tasks Left', val: progress.total_tasks - progress.done_tasks, cls: '' },
          { label: 'Completed Days', val: progress.day_stats.filter(d => d.status === 'completed').length, cls: 'green' },
          { label: 'Missed Days', val: missedDays, cls: 'red' },
          { label: 'Current Day', val: `${progress.current_day}/${progress.total_days}`, cls: 'yellow' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className="stat-label">{s.label}</div>
            <div className={`stat-val ${s.cls}`}>{s.val}</div>
          </div>
        ))}
      </div>
      <div className="card">
        <div className="card-title">Overall Progress</div>
        <div className="prog-bar-wrap" style={{ height: 16 }}><div className="prog-bar" style={{ width: `${progress.pct}%` }} /></div>
        <div className="text-dim mono mt-4">{progress.pct}% complete · {progress.done_tasks} of {progress.total_tasks} tasks done</div>
      </div>
      <div style={{ height: 20 }} />
      <div className="card">
        <div className="card-title">Per-Day Breakdown</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {progress.day_stats.map(d => {
            const pct = d.total ? Math.round((d.done / d.total) * 100) : 0
            const color = d.status === 'completed' ? 'var(--accent2)' : d.status === 'missed' ? 'var(--accent3)' : d.status === 'today' ? 'var(--accent)' : 'var(--muted)'
            return (
              <div key={d.day}>
                <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
                  <span style={{ fontSize: 13 }}>Day {d.day}: {d.title}</span>
                  <span className="mono" style={{ fontSize: 12, color }}>{d.done}/{d.total}</span>
                </div>
                <div className="prog-bar-wrap" style={{ height: 6 }}><div className="prog-bar" style={{ width: `${pct}%`, background: color }} /></div>
              </div>
            )
          })}
        </div>
      </div>
      {missedDays > 0 && (
        <div className="card mt-4" style={{ borderColor: 'rgba(255,107,107,0.3)', marginTop: 20 }}>
          <div className="card-title" style={{ color: 'var(--accent3)' }}>⚠ Missed Tasks Detected</div>
          <p style={{ fontSize: 14, marginBottom: 14, color: 'var(--text-dim)' }}>
            You have {missedDays} missed day(s). Auto Reschedule will move pending tasks to today.
          </p>
          <button className="btn btn-ghost btn-sm" onClick={onReschedule}>🔄 Auto Reschedule Now</button>
        </div>
      )}
    </>
  )
}

function RemindersTab({ plan, reminders, onAdd, onDelete }) {
  const [label, setLabel]   = useState('')
  const [time, setTime]     = useState('09:00')
  const [icon, setIcon]     = useState('📌')
  const icons = ['📌','🔔','📚','⏰','💪','🧠','☕','🌙']

  return (
    <>
      <div className="section-title">Reminders</div>
      {!plan && <div className="card" style={{ marginBottom: 16 }}><p className="text-dim">Generate a plan first — reminders are auto-created when you do.</p></div>}
      <div className="reminder-list">
        {reminders.map(r => (
          <div key={r.id} className={`reminder-item ${r.fired ? 'fired' : ''}`}>
            <div style={{ fontSize: 20 }}>{r.icon}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{r.label}</div>
              <div className="text-dim mono" style={{ fontSize: 12 }}>{r.time} daily {r.fired ? '· ✓ fired' : ''}</div>
            </div>
            <button className="btn btn-danger btn-sm" onClick={() => onDelete(r.id)}>Remove</button>
          </div>
        ))}
        {!reminders.length && <div className="text-dim" style={{ padding: 24, textAlign: 'center' }}>No reminders yet.</div>}
      </div>
      {plan && (
        <div className="card" style={{ marginTop: 24 }}>
          <div className="card-title">Add Custom Reminder</div>
          <div className="flex gap-2 flex-wrap">
            <select className="input-field" value={icon} onChange={e => setIcon(e.target.value)} style={{ width: 64 }}>
              {icons.map(e => <option key={e}>{e}</option>)}
            </select>
            <input className="input-field" style={{ flex: 1, minWidth: 140 }} value={label} onChange={e => setLabel(e.target.value)} placeholder="Reminder label" />
            <input className="input-field" type="time" value={time} onChange={e => setTime(e.target.value)} />
            <button className="btn btn-primary btn-sm" onClick={() => { if (label.trim()) { onAdd(label, time, icon); setLabel('') } }}>Add</button>
          </div>
        </div>
      )}
    </>
  )
}

function AssistantTab({ chatMsgs, chatInput, setChatInput, onSend, loading, chatEndRef, plan }) {
  return (
    <>
      <div className="section-title">AI Study Assistant</div>
      {!plan && <div className="card" style={{ marginBottom: 16, borderColor: 'rgba(200,241,53,0.2)' }}><p style={{ fontSize: 14, color: 'var(--text-dim)' }}>💡 Generate a plan first for context-aware answers. You can still ask general study tips!</p></div>}
      <div className="card">
        <div className="chat-area">
          {chatMsgs.length === 0 && <div className="chat-msg ai">👋 Hi! I'm your AI study assistant. Ask me anything — study tips, topic explanations, or schedule help!</div>}
          {chatMsgs.map((m, i) => <div key={i} className={`chat-msg ${m.role}`}>{m.text}</div>)}
          {loading && <div className="chat-msg ai">⏳ Thinking...</div>}
          <div ref={chatEndRef} />
        </div>
        <div className="chat-input-row">
          <input
            className="input-field"
            value={chatInput}
            onChange={e => setChatInput(e.target.value)}
            placeholder="Ask anything about your study plan..."
            onKeyDown={e => e.key === 'Enter' && onSend()}
          />
          <button className="btn btn-primary btn-sm" onClick={onSend} disabled={loading}>Send</button>
        </div>
      </div>
    </>
  )
}

function Empty({ icon, title, desc, action }) {
  return (
    <div className="empty">
      <div style={{ fontSize: 48, marginBottom: 16 }}>{icon}</div>
      <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>{title}</h3>
      <p className="text-dim" style={{ maxWidth: 320, margin: '0 auto' }}>{desc}</p>
      {action && <button className="btn btn-primary" style={{ marginTop: 20 }} onClick={action.fn}>{action.label}</button>}
    </div>
  )
}
