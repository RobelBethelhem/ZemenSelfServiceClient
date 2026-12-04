// Cash indemnity (Payment Request) — backend: routes/rms/CashIndemnity.js
import { API_BASE } from './base'

const BASE = `${API_BASE}/cash-indemnity`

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

// HRIS details, the positions HRIS lists, where the employee stands (moved out
// of cash? which share is due?) and any request already in progress.
export const fetchCiMe = async ({ accessToken }) => (await get(accessToken, '/me')).data
export const fetchMyCi = async ({ accessToken }) => (await get(accessToken, '/mine')).data
export const fetchCiContext = async ({ accessToken }) => (await get(accessToken, '/context')).data
export const fetchCi = async ({ accessToken, id }) => (await get(accessToken, `/${id}`)).data

export const fetchCiQueue = async ({ accessToken, view, scope = 'pending' }) =>
  (
    await get(
      accessToken,
      `/queue?view=${encodeURIComponent(view)}&scope=${encodeURIComponent(scope)}`,
    )
  ).data

// New request (no id) or fix-and-resend of a returned one (id).
// files: { release_letter?: File, assignment_letter?: File }
export const submitCi = async ({ accessToken, id, files, note }) => {
  const form = new FormData()
  if (note !== undefined) form.append('note', note)
  Object.entries(files || {}).forEach(([kind, file]) => {
    if (file) form.append(kind, file, file.name)
  })
  const response = await fetch(id ? `${BASE}/${id}` : BASE, {
    method: id ? 'PUT' : 'POST',
    headers: { 'x-access-token': accessToken },
    body: form,
  })
  return readJson(response)
}

export const withdrawCi = ({ accessToken, id }) => send(accessToken, 'POST', `/${id}/withdraw`)

// stage: 'check' (HR) | 'approval'; decision: 'approve' | 'return'
export const decideCi = ({ accessToken, id, stage, decision, note }) =>
  send(accessToken, 'POST', `/${id}/${stage}-decision`, { decision, note })

// Finance enters the accumulated amount; the portal works out what to pay.
export const financeApproveCi = ({
  accessToken,
  id,
  accumulated_amount,
  payment_reference,
  note,
}) =>
  send(accessToken, 'POST', `/${id}/finance-decision`, {
    accumulated_amount,
    payment_reference,
    note,
  })

// kind: 'release_letter' | 'assignment_letter'. Fetched as a blob (it needs the
// access token); the caller revokes the object URL.
export const fetchCiFile = async ({ accessToken, id, kind }) => {
  const response = await fetch(`${BASE}/${id}/file/${kind}`, {
    method: 'GET',
    headers: { 'x-access-token': accessToken },
  })
  if (!response.ok) throw new Error('The file could not be opened.')
  const blob = await response.blob()
  return { blob, url: URL.createObjectURL(blob), type: blob.type }
}

export const fetchCiSettings = async ({ accessToken }) =>
  (await get(accessToken, '/admin/settings')).data
export const saveCiSettings = ({ accessToken, settings }) =>
  send(accessToken, 'PUT', '/admin/settings', settings)
export const fetchCiPositions = async ({ accessToken }) =>
  (await get(accessToken, '/admin/positions')).data
export const searchCiUsers = async ({ accessToken, q }) =>
  (await get(accessToken, `/admin/users/search?q=${encodeURIComponent(q)}`)).data
