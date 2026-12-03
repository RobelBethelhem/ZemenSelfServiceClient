import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { useSelector } from 'react-redux'
import {
  CAlert,
  CButton,
  CFormInput,
  CFormSelect,
  CSpinner,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilCloudDownload, cilReload } from '@coreui/icons'
import { fetchAiConversations, fetchFaqSummary } from '../../../api/faqAnalytics'
import { topicLabel } from '../../../api/faq'
import renderRichText from '../../../components/announcement/richText'
import '../Profile/analytics.css'
import './faqAnalytics.css'

// Admin view of the help button: how many employees use it, by department,
// position and years of service, what they search for, which questions they
// read, and every Ask AI question with Zemen AI's answer. The range filter
// scopes every number on the page.

const RANGES = [
  { key: '7', label: 'Last 7 days' },
  { key: '30', label: 'Last 30 days' },
  { key: '90', label: 'Last 90 days' },
  { key: 'all', label: 'All time' },
]

const BREAKDOWNS = [
  { key: 'by_department', label: 'Department' },
  { key: 'by_position', label: 'Position' },
  { key: 'by_experience', label: 'Years of service' },
]

const DAILY_METRICS = [
  { key: 'users', label: 'Employees who opened help', one: 'employee', many: 'employees' },
  { key: 'questions', label: 'Ask AI questions', one: 'question', many: 'questions' },
]

const PAGE_SIZE = 20
const CONVERSATIONS_PAGE = 5
const UNKNOWN = 'Not in HRIS'
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const fmtInt = (n) => Number(n || 0).toLocaleString('en-US')
const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0)
const compact = (n) => (n >= 1000 ? `${Math.round(n / 100) / 10}K` : String(n))
const plural = (n, one, many) => `${fmtInt(n)} ${n === 1 ? one : many}`

const dayParts = (day) => /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day || ''))
const fmtDay = (day) => {
  const m = dayParts(day)
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}` : day
}
const fmtDayLong = (day) => {
  const m = dayParts(day)
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : day
}

const whenFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Africa/Addis_Ababa',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
const fmtWhen = (iso) => (iso ? whenFormat.format(new Date(iso)) : '—')

const fmtYears = (y) => (y == null ? '' : y < 1 ? 'under 1 yr' : `${y} yrs`)

const niceScale = (max) => {
  if (max <= 4) return { top: 4, step: 1 }
  const raw = max / 4
  const pow = 10 ** Math.floor(Math.log10(raw))
  const n = raw / pow
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow
  return { top: Math.ceil(max / step) * step, step }
}

const csvCell = (value) => {
  let s = value == null ? '' : String(value)
  if (/^[=+\-@]/.test(s)) s = `'${s}`
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

// The answers use light Markdown; map it onto what renderRichText supports.
const tidyMarkdown = (s) =>
  String(s || '')
    .replace(/<thought>[\s\S]*?(<\/thought>|$)/gi, '')
    .replace(/^#{1,6}\s+(.+)$/gm, '**$1**')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .trim()

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

const Kpi = ({ label, value, note, meter }) => (
  <div className="zb-pa-kpi">
    <div className="zb-pa-kpi-label">{label}</div>
    <div className="zb-pa-kpi-value">{value}</div>
    {note ? <div className="zb-pa-kpi-note">{note}</div> : null}
    {meter != null ? (
      <div className="zb-pa-meter" role="img" aria-label={`${meter}%`}>
        <span style={{ width: `${Math.min(100, meter)}%` }} />
      </div>
    ) : null}
  </div>
)

const Tip = ({ tip }) =>
  tip ? (
    <div className="zb-pa-tip" style={{ left: tip.x, top: tip.y }} role="status">
      <div className="zb-pa-tip-title">{tip.title}</div>
      {tip.rows.map((r) => (
        <div className="zb-pa-tip-row" key={r.label}>
          <span className={`zb-pa-key${r.muted ? ' is-muted' : ''}`} />
          <strong>{r.value}</strong>
          <span>{r.label}</span>
        </div>
      ))}
    </div>
  ) : null

const tipAt = (container, target, fraction, title, rows) => {
  const c = container.getBoundingClientRect()
  const r = target.getBoundingClientRect()
  const x = Math.min(Math.max(r.left + r.width / 2 - c.left, 90), c.width - 90)
  const y = r.top + r.height * (1 - fraction) - c.top
  return { x, y, title, rows }
}

const DailyChart = ({ daily, metric }) => {
  const chartRef = useRef(null)
  const [tip, setTip] = useState(null)
  const m = DAILY_METRICS.find((x) => x.key === metric) || DAILY_METRICS[0]
  const max = Math.max(0, ...daily.map((d) => d[m.key]))
  const { top, step } = niceScale(Math.max(1, max))
  const ticks = []
  for (let v = 0; v <= top; v += step) ticks.push(v)
  const labelEvery = Math.max(1, Math.ceil(daily.length / 8))

  return (
    <div className="zb-pa-chart" ref={chartRef}>
      <div className="zb-pa-yaxis" aria-hidden="true">
        {ticks.map((v) => (
          <span key={v} style={{ bottom: `${(v / top) * 100}%` }}>
            {compact(v)}
          </span>
        ))}
      </div>
      <div className="zb-pa-plot">
        {ticks.slice(1).map((v) => (
          <span key={v} className="zb-pa-grid" style={{ bottom: `${(v / top) * 100}%` }} />
        ))}
        {daily.map((d) => {
          const value = d[m.key]
          const rows =
            m.key === 'users'
              ? [
                  { label: d.users === 1 ? 'employee' : 'employees', value: fmtInt(d.users) },
                  {
                    label: d.opens === 1 ? 'time opened' : 'times opened',
                    value: fmtInt(d.opens),
                    muted: true,
                  },
                ]
              : [
                  {
                    label: d.questions === 1 ? 'question' : 'questions',
                    value: fmtInt(d.questions),
                  },
                  {
                    label: d.ai_users === 1 ? 'employee asked' : 'employees asked',
                    value: fmtInt(d.ai_users),
                    muted: true,
                  },
                ]
          const show = (e) =>
            setTip(tipAt(chartRef.current, e.currentTarget, value / top, fmtDayLong(d.day), rows))
          return (
            <div
              key={d.day}
              className="zb-pa-slot"
              tabIndex={0}
              aria-label={`${fmtDayLong(d.day)}: ${plural(value, m.one, m.many)}`}
              onMouseEnter={show}
              onFocus={show}
              onMouseLeave={() => setTip(null)}
              onBlur={() => setTip(null)}
            >
              <span className="zb-pa-col" style={{ height: `${(value / top) * 100}%` }} />
            </div>
          )
        })}
      </div>
      <div className="zb-pa-xaxis" aria-hidden="true">
        {daily.map((d, i) =>
          (daily.length - 1 - i) % labelEvery === 0 ? (
            <span key={d.day} style={{ left: `${((i + 0.5) / daily.length) * 100}%` }}>
              {fmtDay(d.day)}
            </span>
          ) : null,
        )}
      </div>
      <Tip tip={tip} />
    </div>
  )
}

// Employees per group (department, position or years of service). The bar is
// how many employees used help at all; the note splits FAQ use from Ask AI.
const GroupBars = ({ groups, onPick, pickLabel }) => {
  const boxRef = useRef(null)
  const [tip, setTip] = useState(null)
  const [all, setAll] = useState(false)
  const shown = all ? groups : groups.slice(0, 12)
  const max = Math.max(1, ...groups.map((g) => g.users))

  return (
    <div ref={boxRef} style={{ position: 'relative' }}>
      <ul className="zb-pa-bars">
        {shown.map((g) => {
          const show = (e) =>
            setTip(
              tipAt(boxRef.current, e.currentTarget.querySelector('.zb-pa-track'), 1, g.label, [
                { label: g.users === 1 ? 'employee' : 'employees', value: fmtInt(g.users) },
                { label: 'opened the FAQ', value: fmtInt(g.help_users), muted: true },
                { label: 'searches', value: fmtInt(g.searches), muted: true },
                { label: 'questions read', value: fmtInt(g.items), muted: true },
                { label: 'asked Zemen AI', value: fmtInt(g.ai_users), muted: true },
                { label: 'AI questions', value: fmtInt(g.ai_questions), muted: true },
              ]),
            )
          return (
            <li
              key={g.key}
              className={`zb-pa-bar-row${onPick ? ' zb-fa-pickable' : ''}`}
              tabIndex={0}
              aria-label={`${g.label}: ${plural(g.users, 'employee', 'employees')}, ${plural(g.ai_questions, 'AI question', 'AI questions')}`}
              title={onPick ? pickLabel : undefined}
              onMouseEnter={show}
              onFocus={show}
              onMouseLeave={() => setTip(null)}
              onBlur={() => setTip(null)}
              onClick={onPick ? () => onPick(g) : undefined}
              onKeyDown={
                onPick
                  ? (e) => {
                      if (e.key === 'Enter') onPick(g)
                    }
                  : undefined
              }
            >
              <span className="zb-pa-bar-label" title={g.label}>
                {g.label}
              </span>
              <span className="zb-pa-track">
                <span className="zb-pa-bar" style={{ width: `${(g.users / max) * 100}%` }} />
              </span>
              <span className="zb-pa-bar-value">
                {fmtInt(g.users)}
                <small>
                  {fmtInt(g.opens)} FAQ · {fmtInt(g.ai_questions)} AI
                </small>
              </span>
            </li>
          )
        })}
      </ul>
      {groups.length > 12 ? (
        <button type="button" className="zb-pa-link mt-2" onClick={() => setAll((v) => !v)}>
          {all ? 'Show the top 12' : `Show all ${groups.length}`}
        </button>
      ) : null}
      <Tip tip={tip} />
    </div>
  )
}

const SearchTable = ({ rows, empty }) =>
  rows.length ? (
    <div className="table-responsive">
      <CTable small hover align="middle" className="zb-pa-table mb-0">
        <CTableHead>
          <CTableRow>
            <CTableHeaderCell>Searched for</CTableHeaderCell>
            <CTableHeaderCell className="is-num">Times</CTableHeaderCell>
            <CTableHeaderCell className="is-num">Employees</CTableHeaderCell>
            <CTableHeaderCell className="is-num">Matches</CTableHeaderCell>
          </CTableRow>
        </CTableHead>
        <CTableBody>
          {rows.map((s) => (
            <CTableRow key={s.query}>
              <CTableDataCell className="zb-fa-query">{s.query}</CTableDataCell>
              <CTableDataCell className="is-num">{fmtInt(s.count)}</CTableDataCell>
              <CTableDataCell className="is-num">{fmtInt(s.users)}</CTableDataCell>
              <CTableDataCell className="is-num">
                {s.results ? fmtInt(s.results) : <span className="zb-fa-nomatch">none</span>}
              </CTableDataCell>
            </CTableRow>
          ))}
        </CTableBody>
      </CTable>
    </div>
  ) : (
    <div className="zb-pa-empty">{empty}</div>
  )

const STATUS_NOTE = {
  failed: { label: 'No answer', className: 'is-failed' },
  stopped: { label: 'Stopped by the employee', className: 'is-stopped' },
}

const Turn = ({ turn }) => {
  const [full, setFull] = useState(false)
  const answer = tidyMarkdown(turn.answer)
  const long = answer.length > 700
  const note = STATUS_NOTE[turn.status]
  return (
    <li className="zb-fa-turn">
      <div className="zb-fa-q">
        <span className="zb-fa-who" aria-hidden="true">
          Q
        </span>
        <div>
          <div className="zb-fa-q-text">{turn.question}</div>
          <div className="zb-fa-meta">{fmtWhen(turn.at)}</div>
        </div>
      </div>
      <div className="zb-fa-a">
        <span className="zb-fa-who is-ai" aria-hidden="true">
          AI
        </span>
        <div className="flex-grow-1 min-w-0">
          {note ? (
            <div className={`zb-fa-status ${note.className}`}>
              {note.label}
              {turn.error ? ` — ${turn.error}` : ''}
            </div>
          ) : null}
          {answer ? (
            <div className={`zb-fa-a-text${long && !full ? ' is-clipped' : ''}`}>
              {renderRichText(answer, `t${turn.at}`)}
            </div>
          ) : null}
          {long ? (
            <button type="button" className="zb-pa-link" onClick={() => setFull((v) => !v)}>
              {full ? 'Show less' : 'Show the full answer'}
            </button>
          ) : null}
          <div className="zb-fa-meta">
            {turn.citations && turn.citations.length ? `Sources: ${turn.citations.join(', ')}` : ''}
            {turn.status === 'answered' && turn.ms
              ? `${turn.citations && turn.citations.length ? ' · ' : ''}answered in ${Math.round(turn.ms / 100) / 10}s`
              : ''}
          </div>
        </div>
      </div>
    </li>
  )
}

const Conversation = ({ c }) => {
  const [open, setOpen] = useState(false)
  const turns = open ? c.turns : c.turns.slice(-2)
  const hidden = c.turns.length - turns.length
  const who = [
    c.department,
    c.position,
    c.job_grade ? `Grade ${c.job_grade}` : '',
    fmtYears(c.service_years),
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <article className="zb-fa-conv">
      <header className="zb-fa-conv-head">
        <div className="zb-pa-who">
          {c.name}
          <small>
            {c.domain_user}
            {c.employee_id ? ` · ${c.employee_id}` : ''}
            {who ? ` · ${who}` : ''}
          </small>
        </div>
        <div className="zb-fa-conv-when">
          <strong>{fmtWhen(c.last_at)}</strong>
          <small>
            {plural(c.turn_count, 'question', 'questions')}
            {c.started_at && c.started_at !== c.last_at
              ? ` · started ${fmtWhen(c.started_at)}`
              : ''}
          </small>
        </div>
      </header>
      {hidden > 0 ? (
        <button type="button" className="zb-pa-link mb-2" onClick={() => setOpen(true)}>
          Show the {plural(hidden, 'earlier question', 'earlier questions')}
        </button>
      ) : null}
      <ol className="zb-fa-turns">
        {turns.map((t, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <Turn key={`${t.at}-${i}`} turn={t} />
        ))}
      </ol>
      {open && c.turns.length > 2 ? (
        <button type="button" className="zb-pa-link" onClick={() => setOpen(false)}>
          Show only the latest
        </button>
      ) : null}
    </article>
  )
}

// Ask AI conversations, newest first, five at a time.
const Conversations = ({ accessToken, range, departments, department, setDepartment, boxRef }) => {
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [more, setMore] = useState(false)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const request = useRef(0)

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 400)
    return () => clearTimeout(t)
  }, [text])

  const fetchPage = useCallback(
    async (offset) => {
      const id = ++request.current
      if (offset) setMore(true)
      else setLoading(true)
      setError('')
      try {
        const payload = await fetchAiConversations({
          accessToken,
          range,
          offset,
          limit: CONVERSATIONS_PAGE,
          q,
          department,
        })
        if (id !== request.current) return
        setRows((prev) => (offset ? [...prev, ...payload.data] : payload.data))
        setTotal(payload.total)
      } catch (e) {
        if (id === request.current) setError(e.message || 'The conversations could not be loaded.')
      } finally {
        if (id === request.current) {
          setLoading(false)
          setMore(false)
        }
      }
    },
    [accessToken, range, q, department],
  )

  useEffect(() => {
    fetchPage(0)
  }, [fetchPage])

  return (
    <section className="zb-pa-card" ref={boxRef}>
      <div className="zb-pa-card-head">
        <div>
          <h2 className="zb-pa-card-title">Ask AI conversations</h2>
          <span className="zb-pa-card-sub">
            What employees asked Zemen AI and what it answered — newest first
          </span>
        </div>
        <span className="zb-pa-card-sub">
          {loading ? '' : `${fmtInt(rows.length)} of ${fmtInt(total)} shown`}
        </span>
      </div>

      <div className="zb-pa-toolbar">
        <CFormInput
          type="search"
          placeholder="Search questions, answers or names"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <CFormSelect
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          aria-label="Department"
        >
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </CFormSelect>
      </div>

      {error ? (
        <CAlert color="danger" className="py-2">
          {error}
        </CAlert>
      ) : null}

      {loading ? (
        <div className="text-center py-4">
          <CSpinner color="primary" size="sm" />
        </div>
      ) : rows.length === 0 ? (
        <div className="zb-pa-empty">
          {q || department
            ? 'No conversations match.'
            : 'Nobody has asked Zemen AI in this period.'}
        </div>
      ) : (
        <>
          {rows.map((c) => (
            <Conversation key={c._id} c={c} />
          ))}
          {rows.length < total ? (
            <div className="text-center mt-3">
              <CButton
                color="secondary"
                variant="outline"
                disabled={more}
                onClick={() => fetchPage(rows.length)}
              >
                {more ? <CSpinner size="sm" className="me-2" /> : null}
                Load more ({fmtInt(total - rows.length)} left)
              </CButton>
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

const FaqAnalytics = () => {
  const accessToken = useSelector((s) => s.user.accessToken)
  const [range, setRange] = useState('30')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [breakdown, setBreakdown] = useState('by_department')
  const [metric, setMetric] = useState('users')
  const [department, setDepartment] = useState('')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('last')
  const [page, setPage] = useState(0)
  const conversationsRef = useRef(null)

  const load = useCallback(
    async (r) => {
      setLoading(true)
      setError('')
      try {
        setData(await fetchFaqSummary({ accessToken, range: r }))
      } catch (e) {
        setError(e.message || 'The analytics could not be loaded.')
      } finally {
        setLoading(false)
      }
    },
    [accessToken],
  )

  useEffect(() => {
    load(range)
  }, [load, range])

  useEffect(() => setPage(0), [query, sort, range])

  const rows = useMemo(() => {
    if (!data) return []
    const q = query.trim().toLowerCase()
    const list = data.people.filter(
      (p) =>
        !q ||
        [p.name, p.domain_user, p.department, p.position]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q)),
    )
    const by = {
      last: (a, b) => new Date(b.last_at || 0) - new Date(a.last_at || 0),
      ai: (a, b) => b.ai_questions - a.ai_questions || b.opens - a.opens,
      faq: (a, b) => b.opens + b.searches + b.items - (a.opens + a.searches + a.items),
      name: (a, b) => String(a.name).localeCompare(String(b.name)),
    }
    return [...list].sort(by[sort] || by.last)
  }, [data, query, sort])

  const departments = useMemo(
    () => (data ? data.by_department.map((g) => g.label).sort((a, b) => a.localeCompare(b)) : []),
    [data],
  )

  const pickDepartment = (g) => {
    setDepartment(g.label === UNKNOWN ? UNKNOWN : g.label)
    if (conversationsRef.current) {
      conversationsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const exportCsv = () => {
    const head = [
      'Name',
      'Domain user',
      'Department',
      'Position',
      'Job grade',
      'Years of service',
      'Opened FAQ',
      'Searches',
      'Questions read',
      'Ask AI questions',
      'Ask AI conversations',
      'Last activity',
    ]
    const lines = rows.map((p) =>
      [
        p.name,
        p.domain_user,
        p.department,
        p.position,
        p.job_grade,
        p.service_years,
        p.opens,
        p.searches,
        p.items,
        p.ai_questions,
        p.ai_conversations,
        p.last_at ? new Date(p.last_at).toISOString() : '',
      ]
        .map(csvCell)
        .join(','),
    )
    const blob = new Blob([`﻿${[head.join(','), ...lines].join('\n')}`], {
      type: 'text/csv;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `faq-usage-${range === 'all' ? 'all-time' : `last-${range}-days`}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  if (!data && loading) {
    return (
      <div className="zb-pa text-center py-5">
        <CSpinner color="primary" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="zb-pa">
        <CAlert color="danger" className="d-flex align-items-center justify-content-between gap-3">
          <span>{error}</span>
          <CButton color="danger" variant="outline" size="sm" onClick={() => load(range)}>
            Try again
          </CButton>
        </CAlert>
      </div>
    )
  }

  const t = data.totals
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const pageRows = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const groups = data[breakdown] || []
  const answerRate = pct(t.ai_answered, t.ai_questions)

  return (
    <div className="zb-pa zb-fa">
      <div className="zb-pa-head">
        <div>
          <h1 className="zb-pa-title">FAQ &amp; Ask AI analytics</h1>
          <p className="zb-pa-sub">
            How employees use the help button: who opens the FAQ, what they search for and read, and
            what they ask Zemen AI — by department, position and years of service.
          </p>
        </div>
        <div className="zb-pa-filters">
          <div className="zb-pa-seg" role="group" aria-label="Date range">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                aria-pressed={range === r.key}
                onClick={() => setRange(r.key)}
              >
                {r.label}
              </button>
            ))}
          </div>
          <CButton
            color="secondary"
            variant="outline"
            size="sm"
            onClick={() => load(range)}
            disabled={loading}
            title="Refresh"
          >
            <CIcon icon={cilReload} />
          </CButton>
          <span className="zb-pa-updated">Updated {fmtWhen(data.generated_at)}</span>
        </div>
      </div>

      {error ? (
        <CAlert color="danger" dismissible onClose={() => setError('')}>
          {error}
        </CAlert>
      ) : null}

      <div className={`zb-pa-body${loading ? ' is-refreshing' : ''}`}>
        <div className="zb-pa-kpis">
          <Kpi
            label="Employees who used help"
            value={fmtInt(t.users)}
            note={`of ${fmtInt(t.portal_users)} portal users · ${pct(t.users, t.portal_users)}%`}
            meter={pct(t.users, t.portal_users)}
          />
          <Kpi
            label="Opened the FAQ"
            value={fmtInt(t.help_users)}
            note={`${plural(t.opens, 'time', 'times')} in all`}
          />
          <Kpi
            label="FAQ searches"
            value={fmtInt(t.searches)}
            note={`by ${plural(t.search_users, 'employee', 'employees')} · ${plural(t.item_views, 'answer', 'answers')} read`}
          />
          <Kpi
            label="Asked Zemen AI"
            value={fmtInt(t.ai_users)}
            note={`${plural(t.ai_questions, 'question', 'questions')} in ${plural(t.ai_conversations, 'chat', 'chats')}`}
          />
          <Kpi
            label="Zemen AI answered"
            value={t.ai_questions ? `${answerRate}%` : '—'}
            note={
              t.ai_questions
                ? `${fmtInt(t.ai_failed)} failed · ${fmtInt(t.ai_stopped)} stopped${t.ai_avg_seconds ? ` · ${t.ai_avg_seconds}s average` : ''}`
                : 'No questions yet'
            }
            meter={t.ai_questions ? answerRate : null}
          />
        </div>

        <section className="zb-pa-card">
          <div className="zb-pa-card-head">
            <div>
              <h2 className="zb-pa-card-title">
                {DAILY_METRICS.find((m) => m.key === metric).label} per day
              </h2>
              <span className="zb-pa-card-sub">
                Addis Ababa days{range === 'all' ? ', from the first use' : ''}
              </span>
            </div>
            <div className="zb-pa-seg" role="group" aria-label="Daily measure">
              {DAILY_METRICS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  aria-pressed={metric === m.key}
                  onClick={() => setMetric(m.key)}
                >
                  {m.key === 'users' ? 'FAQ' : 'Ask AI'}
                </button>
              ))}
            </div>
          </div>
          <DailyChart daily={data.daily} metric={metric} />
        </section>

        <section className="zb-pa-card">
          <div className="zb-pa-card-head">
            <div>
              <h2 className="zb-pa-card-title">Who uses help</h2>
              <span className="zb-pa-card-sub">
                Employees who opened the FAQ or asked Zemen AI
                {breakdown === 'by_department'
                  ? ' · click a department to read its AI questions'
                  : ''}
              </span>
            </div>
            <div className="zb-pa-seg" role="group" aria-label="Group by">
              {BREAKDOWNS.map((b) => (
                <button
                  key={b.key}
                  type="button"
                  aria-pressed={breakdown === b.key}
                  onClick={() => setBreakdown(b.key)}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
          {groups.length ? (
            <GroupBars
              key={breakdown}
              groups={groups}
              onPick={breakdown === 'by_department' ? pickDepartment : null}
              pickLabel="Show this department's Ask AI conversations"
            />
          ) : (
            <div className="zb-pa-empty">Nobody used help in this period.</div>
          )}
        </section>

        <div className="zb-pa-row">
          <section className="zb-pa-card">
            <div className="zb-pa-card-head">
              <h2 className="zb-pa-card-title">What employees search for</h2>
              <span className="zb-pa-card-sub">Most frequent FAQ searches</span>
            </div>
            <SearchTable rows={data.top_searches} empty="No searches in this period." />
          </section>

          <section className="zb-pa-card">
            <div className="zb-pa-card-head">
              <h2 className="zb-pa-card-title">Most-read answers</h2>
              <span className="zb-pa-card-sub">FAQ questions employees opened</span>
            </div>
            {data.top_items.length ? (
              <ol className="zb-fa-items">
                {data.top_items.map((it) => (
                  <li key={it.faq_id}>
                    <span className="zb-fa-item-q">
                      {it.question}
                      {it.topic ? <small>{topicLabel(it.topic)}</small> : null}
                    </span>
                    <span className="zb-fa-item-n">
                      <strong>{fmtInt(it.views)}</strong>
                      <small>{plural(it.users, 'employee', 'employees')}</small>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="zb-pa-empty">No answers were opened in this period.</div>
            )}
          </section>
        </div>

        <section className="zb-pa-card">
          <div className="zb-pa-card-head">
            <div>
              <h2 className="zb-pa-card-title">Searches with no answer</h2>
              <span className="zb-pa-card-sub">
                The FAQ had nothing for these — good candidates for new questions
              </span>
            </div>
          </div>
          <SearchTable rows={data.unanswered_searches} empty="Every search found something." />
        </section>

        <Conversations
          accessToken={accessToken}
          range={range}
          departments={departments}
          department={department}
          setDepartment={setDepartment}
          boxRef={conversationsRef}
        />

        <section className="zb-pa-card">
          <div className="zb-pa-card-head">
            <div>
              <h2 className="zb-pa-card-title">Employees</h2>
              <span className="zb-pa-card-sub">
                {fmtInt(rows.length)} of {fmtInt(data.people.length)} shown
              </span>
            </div>
            <CButton
              color="secondary"
              variant="outline"
              size="sm"
              onClick={exportCsv}
              disabled={!rows.length}
            >
              <CIcon icon={cilCloudDownload} className="me-1" />
              Download CSV
            </CButton>
          </div>

          <div className="zb-pa-toolbar">
            <CFormInput
              type="search"
              placeholder="Search by name, department or position"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <CFormSelect value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
              <option value="last">Latest activity first</option>
              <option value="ai">Most AI questions first</option>
              <option value="faq">Most FAQ use first</option>
              <option value="name">Name A–Z</option>
            </CFormSelect>
          </div>

          {rows.length ? (
            <>
              <div className="table-responsive">
                <CTable hover align="middle" className="zb-pa-table mb-0">
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>Employee</CTableHeaderCell>
                      <CTableHeaderCell>Position</CTableHeaderCell>
                      <CTableHeaderCell>Service</CTableHeaderCell>
                      <CTableHeaderCell className="is-num">Opened FAQ</CTableHeaderCell>
                      <CTableHeaderCell className="is-num">Searches</CTableHeaderCell>
                      <CTableHeaderCell className="is-num">Read</CTableHeaderCell>
                      <CTableHeaderCell className="is-num">AI questions</CTableHeaderCell>
                      <CTableHeaderCell>Last activity</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {pageRows.map((p) => (
                      <CTableRow key={p.domain_user}>
                        <CTableDataCell>
                          <div className="zb-pa-who">
                            {p.name}
                            <small>
                              {p.domain_user}
                              {p.department ? ` · ${p.department}` : ''}
                            </small>
                          </div>
                        </CTableDataCell>
                        <CTableDataCell>
                          {p.position || '—'}
                          {p.job_grade ? (
                            <div className="small text-medium-emphasis">Grade {p.job_grade}</div>
                          ) : null}
                        </CTableDataCell>
                        <CTableDataCell>{fmtYears(p.service_years) || '—'}</CTableDataCell>
                        <CTableDataCell className="is-num">{fmtInt(p.opens)}</CTableDataCell>
                        <CTableDataCell className="is-num">{fmtInt(p.searches)}</CTableDataCell>
                        <CTableDataCell className="is-num">{fmtInt(p.items)}</CTableDataCell>
                        <CTableDataCell className="is-num">{fmtInt(p.ai_questions)}</CTableDataCell>
                        <CTableDataCell>{fmtWhen(p.last_at)}</CTableDataCell>
                      </CTableRow>
                    ))}
                  </CTableBody>
                </CTable>
              </div>
              {pages > 1 ? (
                <div className="zb-pa-pager">
                  <span>
                    Page {page + 1} of {pages}
                  </span>
                  <span className="d-flex gap-2">
                    <CButton
                      size="sm"
                      color="secondary"
                      variant="outline"
                      disabled={page === 0}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      Previous
                    </CButton>
                    <CButton
                      size="sm"
                      color="secondary"
                      variant="outline"
                      disabled={page >= pages - 1}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </CButton>
                  </span>
                </div>
              ) : null}
            </>
          ) : (
            <div className="zb-pa-empty">
              {data.people.length ? 'No employee matches.' : 'Nobody used help in this period.'}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

Kpi.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.node.isRequired,
  note: PropTypes.node,
  meter: PropTypes.number,
}
Tip.propTypes = { tip: PropTypes.object }
DailyChart.propTypes = { daily: PropTypes.array.isRequired, metric: PropTypes.string.isRequired }
GroupBars.propTypes = {
  groups: PropTypes.array.isRequired,
  onPick: PropTypes.func,
  pickLabel: PropTypes.string,
}
SearchTable.propTypes = { rows: PropTypes.array.isRequired, empty: PropTypes.string.isRequired }
Turn.propTypes = { turn: PropTypes.object.isRequired }
Conversation.propTypes = { c: PropTypes.object.isRequired }
Conversations.propTypes = {
  accessToken: PropTypes.string,
  range: PropTypes.string.isRequired,
  departments: PropTypes.array.isRequired,
  department: PropTypes.string.isRequired,
  setDepartment: PropTypes.func.isRequired,
  boxRef: PropTypes.object.isRequired,
}

export default FaqAnalytics
