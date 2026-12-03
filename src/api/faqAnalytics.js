// FAQ Analytics — backend: routes/rms/FaqAnalytics.js. The help button
// reports what employees do; admins read the summary and the Ask AI
// conversations.
import { API_BASE } from './base'

const BASE = `${API_BASE}/faq-analytics`

const readJson = async (response) => {
  const payload = await response.json().catch(() => ({}))
  if (!response.ok || payload.error) {
    throw new Error(payload.message || `Request failed (${response.status})`)
  }
  return payload
}

// Fire and forget: usage logging must never get in the employee's way.
// event: 'open' | 'search' | 'item' | 'ai_mode'
export const trackFaq = (accessToken, body) => {
  if (!accessToken) return
  fetch(`${BASE}/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-access-token': accessToken },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => {})
}

export const fetchFaqSummary = async ({ accessToken, range }) => {
  const response = await fetch(`${BASE}/admin/summary?range=${encodeURIComponent(range)}`, {
    headers: { 'x-access-token': accessToken },
  })
  return (await readJson(response)).data
}

export const fetchAiConversations = async ({
  accessToken,
  range,
  offset = 0,
  limit = 5,
  q = '',
  department = '',
}) => {
  const params = new URLSearchParams({ range, offset: String(offset), limit: String(limit) })
  if (q) params.set('q', q)
  if (department) params.set('department', department)
  const response = await fetch(`${BASE}/admin/conversations?${params.toString()}`, {
    headers: { 'x-access-token': accessToken },
  })
  return readJson(response)
}
