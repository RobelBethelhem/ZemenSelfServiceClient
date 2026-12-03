// Ask AI — Zemen AI (the bank's internal policy assistant), reached through
// the portal backend (routes/rms/ZemenAi.js) because Zemen AI only accepts
// browser calls from its own site.
import { API_BASE } from './base'

// Splits one server-sent-event block into its event name and data. Data is
// JSON on Zemen AI ("Hello" for a token, {...} for status/done); plain text
// is passed through as a string.
const parseBlock = (block) => {
  let event = 'message'
  const data = []
  block.split('\n').forEach((line) => {
    if (!line || line.startsWith(':')) return // ": keepalive"
    const at = line.indexOf(':')
    const field = at < 0 ? line : line.slice(0, at)
    let value = at < 0 ? '' : line.slice(at + 1)
    if (value.startsWith(' ')) value = value.slice(1)
    if (field === 'event') event = value
    else if (field === 'data') data.push(value)
  })
  if (!data.length) return null
  const raw = data.join('\n')
  try {
    return { event, data: JSON.parse(raw) }
  } catch (e) {
    return { event, data: raw }
  }
}

// Calls onEvent(event, data) for each event as it streams in: citations,
// status, tier, token, done (and error, from the backend). Resolves when the
// stream ends; rejects with a readable message when the request fails.
// Admins: step-by-step check from the portal server to Zemen AI (DNS, TCP,
// certificate, one real question), which commit is running, recent failures.
export const diagnoseZemenAi = async ({ accessToken }) => {
  const response = await fetch(`${API_BASE}/ai/diagnose`, {
    method: 'GET',
    headers: { 'x-access-token': accessToken },
  })
  const payload = await response.json().catch(() => null)
  if (response.status === 404 && !payload) {
    // Express's "Cannot GET" page: the route does not exist yet.
    const error = new Error('outdated')
    error.outdated = true
    throw error
  }
  if (!response.ok || !payload || payload.error) {
    throw new Error((payload && payload.message) || `The check failed (${response.status}).`)
  }
  return payload.data
}

// `sessionId` groups the questions of one chat for FAQ Analytics.
export const askZemenAi = async ({
  accessToken,
  query,
  history = [],
  sessionId,
  signal,
  onEvent,
}) => {
  const response = await fetch(`${API_BASE}/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-access-token': accessToken },
    body: JSON.stringify({ query, history, session_id: sessionId }),
    signal,
  })
  if (!response.ok || !response.body) {
    const payload = await response.json().catch(() => ({}))
    const error = new Error(
      payload.message || `Zemen AI is not available right now (${response.status}).`,
    )
    error.status = response.status
    // Why the portal server could not reach Zemen AI (DNS, firewall,
    // certificate, …) — shown to admins only.
    error.detail = payload.detail || ''
    // 'portal-server' (Zemen AI never answered) or 'zemen-ai' (it answered
    // with an error), plus the raw error code or Zemen AI's status and body.
    error.source = payload.source || ''
    error.upstream = payload.upstream || null
    // The current backend stamps every 502 with `relay`; a 502 message
    // without it came from the backend version before this update.
    error.outdated = response.status === 502 && !!payload.message && !payload.relay
    throw error
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  const drain = () => {
    let cut = buffer.indexOf('\n\n')
    while (cut >= 0) {
      const parsed = parseBlock(buffer.slice(0, cut))
      buffer = buffer.slice(cut + 2)
      if (parsed) onEvent(parsed.event, parsed.data)
      cut = buffer.indexOf('\n\n')
    }
  }

  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n')
    drain()
  }
  buffer += decoder.decode().replace(/\r\n/g, '\n')
  drain()
  if (buffer.trim()) {
    const parsed = parseBlock(buffer)
    if (parsed) onEvent(parsed.event, parsed.data)
  }
}
