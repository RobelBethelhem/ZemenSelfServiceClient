import React, { useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { jwtDecode } from 'jwt-decode'
import { askZemenAi } from '../../api/zemenAi'
import AiDiagnostics from './AiDiagnostics'
import renderRichText from '../announcement/richText'

// The "Ask AI" side of the help panel: a chat with Zemen AI. The conversation
// is kept for this browser session (sessionStorage), so closing the panel or
// changing page does not lose it; signing out of the browser session does.
// The portal backend keeps each question and answer for FAQ Analytics, grouped
// by a chat id that "New chat" renews; the panel says so.

const STORE_KEY = 'zbss.ai.chat'
const SESSION_KEY = 'zbss.ai.session'
const MAX_HISTORY = 12

const SUGGESTIONS = [
  'What is the annual leave policy?',
  'What does the medical benefit cover for my family?',
  'What are the rules for working remotely?',
]

const readStore = () => {
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(STORE_KEY) || '[]')
    return Array.isArray(parsed)
      ? parsed.filter((m) => m && m.role && typeof m.content === 'string')
      : []
  } catch (e) {
    return []
  }
}

const writeStore = (messages) => {
  try {
    window.sessionStorage.setItem(STORE_KEY, JSON.stringify(messages.slice(-40)))
  } catch (e) {
    /* storage full or blocked — the chat just won't survive a reload */
  }
}

const makeSessionId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`

const startSession = () => {
  const id = makeSessionId()
  try {
    window.sessionStorage.setItem(SESSION_KEY, id)
  } catch (e) {
    /* blocked storage: a new id per page load is fine */
  }
  return id
}

const readSession = () => {
  try {
    const id = window.sessionStorage.getItem(SESSION_KEY)
    if (id && /^[A-Za-z0-9_-]{8,64}$/.test(id)) return id
  } catch (e) {
    /* fall through */
  }
  return startSession()
}

let seq = 0
const newId = () => {
  seq += 1
  return `m${Date.now().toString(36)}${seq}`
}

// The model's private <thought> notes are never shown.
const stripThoughts = (s) =>
  String(s || '')
    .replace(/<thought>[\s\S]*?(<\/thought>|$)/gi, '')
    .trim()

// Light Markdown the answers use, mapped onto what renderRichText supports:
// headings become bold lines and bullets become "•".
const tidyMarkdown = (s) =>
  stripThoughts(s)
    .replace(/^#{1,6}\s+(.+)$/gm, '**$1**')
    .replace(/^\s*[-*]\s+/gm, '• ')

// What Zemen AI is sent as the earlier conversation: only questions that got
// an answer, each followed by that answer. A question whose answer failed is
// left out, so the history never holds two questions in a row.
const historyOf = (messages) => {
  const turns = []
  for (let i = 0; i < messages.length - 1; i += 1) {
    const q = messages[i]
    const a = messages[i + 1]
    const answer = a && a.role === 'assistant' && !a.pending && !a.error && stripThoughts(a.content)
    if (q.role === 'user' && answer) {
      turns.push({ role: 'user', content: q.content }, { role: 'assistant', content: answer })
      i += 1
    }
  }
  return turns.slice(-MAX_HISTORY)
}

const isAdminToken = (token) => {
  try {
    const roles = jwtDecode(token).roles
    return Array.isArray(roles) ? roles.includes('admin') : roles === 'admin'
  } catch (e) {
    return false
  }
}

const SOURCE_LABEL = {
  'portal-server': 'the portal server (Zemen AI never answered)',
  'zemen-ai': 'the Zemen AI server',
}

// The raw thing that failed: Zemen AI's status and body, or the error code.
const upstreamText = (u) => {
  if (!u) return ''
  if (u.status) return `HTTP ${u.status}${u.body ? `\n${String(u.body).slice(0, 500)}` : ''}`
  return [u.stage, u.code, u.message].filter(Boolean).join(' · ')
}

const citationLabel = (c) => {
  if (!c) return null
  if (typeof c === 'string') return c
  const base = c.title || c.name || c.source || c.document || c.file || null
  return base ? String(base) : null
}

const AiChat = ({ accessToken }) => {
  const [messages, setMessages] = useState(readStore)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [checking, setChecking] = useState(false) // admin connection check open
  const sessionRef = useRef(null)
  if (sessionRef.current === null) sessionRef.current = readSession()
  const abortRef = useRef(null)
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const isAdmin = useMemo(() => isAdminToken(accessToken), [accessToken])

  useEffect(() => {
    writeStore(messages.filter((m) => !m.pending))
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages])

  // Closing the panel mid-answer stops the request; what arrived is kept.
  useEffect(
    () => () => {
      if (abortRef.current) abortRef.current.abort()
    },
    [],
  )

  const patch = (id, change) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...change(m) } : m)))

  // `base` replaces the conversation before asking — Try again passes it
  // without the failed question and answer.
  const send = async (text, base) => {
    const query = String(text || '').trim()
    if (!query || busy) return

    const prior = base || messages
    const history = historyOf(prior)

    const answerId = newId()
    setMessages([
      ...prior,
      { id: newId(), role: 'user', content: query },
      { id: answerId, role: 'assistant', content: '', pending: true },
    ])
    setInput('')
    setBusy(true)
    setStatus('Thinking…')

    const controller = new AbortController()
    abortRef.current = controller
    try {
      await askZemenAi({
        accessToken,
        query,
        history,
        sessionId: sessionRef.current,
        signal: controller.signal,
        onEvent: (event, data) => {
          if (event === 'token' && typeof data === 'string') {
            setStatus('')
            patch(answerId, (m) => ({ content: m.content + data }))
          } else if (event === 'status' && data && data.message) {
            setStatus(String(data.message))
          } else if (event === 'citations' && Array.isArray(data) && data.length) {
            patch(answerId, () => ({
              citations: data.map(citationLabel).filter(Boolean).slice(0, 6),
            }))
          } else if (event === 'error') {
            patch(answerId, () => ({
              error: (data && data.message) || 'The answer was interrupted.',
            }))
          }
        },
      })
      patch(answerId, (m) => ({
        pending: false,
        error:
          m.error || (stripThoughts(m.content) ? '' : 'No answer came back. Please try again.'),
      }))
    } catch (e) {
      const stopped = e && e.name === 'AbortError'
      patch(answerId, (m) => ({
        pending: false,
        stopped,
        error: stopped ? '' : e.message || 'Zemen AI is not available right now.',
        detail: stopped ? '' : (e && e.detail) || '',
        source: stopped ? '' : (e && e.source) || '',
        upstream: stopped ? '' : upstreamText(e && e.upstream),
        outdated: !stopped && !!(e && e.outdated),
      }))
    } finally {
      abortRef.current = null
      setBusy(false)
      setStatus('')
      if (inputRef.current) inputRef.current.focus()
    }
  }

  const stop = () => {
    if (abortRef.current) abortRef.current.abort()
  }

  // Ask the failed question again, in place of the failed attempt.
  const retry = (answerId) => {
    const at = messages.findIndex((m) => m.id === answerId)
    const question = at > 0 ? messages[at - 1] : null
    if (!question || question.role !== 'user') return
    send(question.content, [...messages.slice(0, at - 1), ...messages.slice(at + 1)])
  }

  const clear = () => {
    stop()
    setMessages([])
    sessionRef.current = startSession()
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send(input)
    }
  }

  if (checking && isAdmin) {
    return (
      <div className="zb-ai">
        <AiDiagnostics accessToken={accessToken} onClose={() => setChecking(false)} />
      </div>
    )
  }

  return (
    <div className="zb-ai">
      <div className="zb-ai-list" ref={listRef} aria-live="polite">
        {messages.length === 0 ? (
          <div className="zb-ai-welcome">
            <div className="zb-ai-badge" aria-hidden="true">
              AI
            </div>
            <div className="zb-ai-welcome-title">Ask Zemen AI</div>
            <p>
              Answers come from Zemen Bank&apos;s policy documents and knowledge base. Ask in your
              own words.
            </p>
            <div className="zb-ai-suggestions">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => send(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) =>
            m.role === 'user' ? (
              <div key={m.id} className="zb-ai-msg is-user">
                <div className="zb-ai-bubble">{m.content}</div>
              </div>
            ) : (
              <div key={m.id} className="zb-ai-msg is-ai">
                <span className="zb-ai-avatar" aria-hidden="true">
                  AI
                </span>
                <div className="zb-ai-bubble">
                  {stripThoughts(m.content) ? (
                    <div className="zb-ai-text">
                      {renderRichText(tidyMarkdown(m.content), m.id)}
                    </div>
                  ) : m.pending ? (
                    <div className="zb-ai-typing">
                      <span />
                      <span />
                      <span />
                      {status ? <em>{status}</em> : null}
                    </div>
                  ) : null}
                  {m.stopped ? <div className="zb-ai-note">Stopped.</div> : null}
                  {m.error ? (
                    <div className="zb-ai-error">
                      <div>{m.error}</div>
                      {isAdmin && (m.detail || m.source || m.outdated) ? (
                        <div className="zb-ai-detail">
                          <strong>For admins:</strong>{' '}
                          {m.outdated ? (
                            <>
                              this error came from the portal backend&apos;s previous version, which
                              is still running. Restart the backend site in IIS, then try again.
                            </>
                          ) : (
                            <>
                              {m.source ? (
                                <div>
                                  <strong>From:</strong> {SOURCE_LABEL[m.source] || m.source}
                                </div>
                              ) : null}
                              {m.detail ? <div>{m.detail}</div> : null}
                              {m.upstream ? <code>{m.upstream}</code> : null}
                            </>
                          )}
                        </div>
                      ) : null}
                      {busy ? null : (
                        <span className="zb-ai-error-actions">
                          <button type="button" className="zb-ai-retry" onClick={() => retry(m.id)}>
                            Try again
                          </button>
                          {isAdmin ? (
                            <button
                              type="button"
                              className="zb-ai-retry"
                              onClick={() => setChecking(true)}
                            >
                              Connection check
                            </button>
                          ) : null}
                        </span>
                      )}
                    </div>
                  ) : null}
                  {m.citations && m.citations.length ? (
                    <div className="zb-ai-cites">
                      <span>Sources:</span>
                      {m.citations.map((c) => (
                        <span key={c} className="zb-ai-cite">
                          {c}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ),
          )
        )}
      </div>

      <div className="zb-ai-compose">
        <textarea
          ref={inputRef}
          rows={1}
          value={input}
          maxLength={2000}
          placeholder="Ask about a policy or procedure…"
          aria-label="Ask Zemen AI"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
        />
        {busy ? (
          <button type="button" className="zb-ai-send is-stop" onClick={stop} aria-label="Stop">
            ■
          </button>
        ) : (
          <button
            type="button"
            className="zb-ai-send"
            onClick={() => send(input)}
            disabled={!input.trim()}
            aria-label="Send"
          >
            ➤
          </button>
        )}
      </div>
      <div className="zb-ai-foot">
        <span>
          Zemen AI can make mistakes — check important answers with HR. Questions and answers are
          saved to improve this help.
        </span>
        {isAdmin ? (
          <button type="button" onClick={() => setChecking(true)} disabled={busy}>
            Connection check
          </button>
        ) : null}
        {messages.length ? (
          <button type="button" onClick={clear} disabled={busy}>
            New chat
          </button>
        ) : null}
      </div>
    </div>
  )
}

AiChat.propTypes = {
  accessToken: PropTypes.string,
}

export default AiChat
