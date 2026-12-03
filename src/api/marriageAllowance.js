// Marriage allowance (Payment Request) — backend: routes/rms/MarriageAllowance.js
import { API_BASE } from './base'

const BASE = `${API_BASE}/marriage-allowance`

const readJson = async (response) => {
  const payload = await response.json().catch(() => ({}))
  if (!response.ok || payload.error) {
    const error = new Error(payload.message || `Request failed (${response.status})`)
    error.status = response.status
    error.code = payload.code || ''
    error.data = payload.data || null
    throw error
  }
  return payload
}

const get = async (accessToken, path) => {
  const response = await fetch(`${BASE}${path}`, {
    method: 'GET',
    headers: { 'x-access-token': accessToken },
  })
  return readJson(response)
}

const send = async (accessToken, method, path, body) => {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-access-token': accessToken },
    body: JSON.stringify(body || {}),
  })
  return readJson(response)
}

// HRIS details, eligibility (waiting period after hire), the marriage date
// window, and any request already in progress.
export const fetchMaMe = async ({ accessToken }) => (await get(accessToken, '/me')).data
export const fetchMyMa = async ({ accessToken }) => (await get(accessToken, '/mine')).data
export const fetchMaContext = async ({ accessToken }) => (await get(accessToken, '/context')).data
export const fetchMa = async ({ accessToken, id }) => (await get(accessToken, `/${id}`)).data

export const fetchMaQueue = async ({ accessToken, view, scope = 'pending' }) =>
  (
    await get(
      accessToken,
      `/queue?view=${encodeURIComponent(view)}&scope=${encodeURIComponent(scope)}`,
    )
  ).data

// New request (no id) or fix-and-resend of a returned one (id). `schedule`:
// not yet eligible — let the portal send it on the first eligible day.
export const submitMa = async ({ accessToken, id, fields, file, schedule = false }) => {
  const form = new FormData()
  Object.entries(fields).forEach(([key, value]) => form.append(key, value == null ? '' : value))
  if (schedule) form.append('schedule', 'true')
  if (file) form.append('certificate', file, file.name)
  const response = await fetch(id ? `${BASE}/${id}` : BASE, {
    method: id ? 'PUT' : 'POST',
    headers: { 'x-access-token': accessToken },
    body: form,
  })
  return readJson(response)
}

export const withdrawMa = ({ accessToken, id }) => send(accessToken, 'POST', `/${id}/withdraw`)

// stage: 'check' (HR) | 'approval'; decision: 'approve' | 'return'
export const decideMa = ({ accessToken, id, stage, decision, note }) =>
  send(accessToken, 'POST', `/${id}/${stage}-decision`, { decision, note })

export const financeApproveMa = ({ accessToken, id, payment_reference, note }) =>
  send(accessToken, 'POST', `/${id}/finance-decision`, { payment_reference, note })

// The certificate needs the access token, so it is fetched as a blob; the
// caller revokes the object URL.
export const fetchMaCertificate = async ({ accessToken, id }) => {
  const response = await fetch(`${BASE}/${id}/certificate`, {
    method: 'GET',
    headers: { 'x-access-token': accessToken },
  })
  if (!response.ok) throw new Error('The certificate could not be opened.')
  const blob = await response.blob()
  return { blob, url: URL.createObjectURL(blob), type: blob.type }
}

export const fetchMaSettings = async ({ accessToken }) =>
  (await get(accessToken, '/admin/settings')).data
export const saveMaSettings = ({ accessToken, settings }) =>
  send(accessToken, 'PUT', '/admin/settings', settings)
export const fetchMaGrades = async ({ accessToken }) => get(accessToken, '/admin/grades')
export const searchMaUsers = async ({ accessToken, q }) =>
  (await get(accessToken, `/admin/users/search?q=${encodeURIComponent(q)}`)).data
