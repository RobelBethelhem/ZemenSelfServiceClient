// Medical reimbursement (cash-back) claims — backend: routes/rms/MedicalClaim.js
import { API_BASE } from './base'

const BASE = `${API_BASE}/medical-claim`

const readJson = async (response) => {
  const payload = await response.json().catch(() => ({}))
  if (!response.ok || payload.error) {
    const error = new Error(payload.message || `Request failed (${response.status})`)
    error.status = response.status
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

export const fetchClaimContext = async ({ accessToken }) =>
  (await get(accessToken, '/context')).data
export const fetchMyClaims = async ({ accessToken }) => (await get(accessToken, '/mine')).data
// The caller's name, employee ID and department as HRIS has them.
export const fetchClaimIdentity = async ({ accessToken }) => (await get(accessToken, '/me')).data
export const fetchClaim = async ({ accessToken, id }) => (await get(accessToken, `/${id}`)).data

export const fetchClaimQueue = async ({ accessToken, view, scope = 'pending' }) =>
  (
    await get(
      accessToken,
      `/queue?view=${encodeURIComponent(view)}&scope=${encodeURIComponent(scope)}`,
    )
  ).data

// New claim (no id) or amend-and-resend (id). `files` is [{ kind, file }];
// the form field name is the document kind.
export const submitClaim = async ({
  accessToken,
  id,
  fields,
  files = [],
  removeAttachments = [],
}) => {
  const form = new FormData()
  Object.entries(fields).forEach(([key, value]) => {
    form.append(
      key,
      Array.isArray(value) ? JSON.stringify(value) : value == null ? '' : String(value),
    )
  })
  if (removeAttachments.length) form.append('remove_attachments', JSON.stringify(removeAttachments))
  files.forEach(({ kind, file }) => form.append(kind, file, file.name))
  const response = await fetch(id ? `${BASE}/${id}` : BASE, {
    method: id ? 'PUT' : 'POST',
    headers: { 'x-access-token': accessToken },
    body: form,
  })
  return readJson(response)
}

export const withdrawClaim = ({ accessToken, id }) => send(accessToken, 'POST', `/${id}/withdraw`)

// stage: 'hr' | 'director'; decision: 'approve' | 'reject'
export const decideClaim = ({ accessToken, id, stage, decision, note }) =>
  send(accessToken, 'POST', `/${id}/${stage}-decision`, { decision, note })

export const payClaim = ({ accessToken, id, payment_reference, paid_amount, note }) =>
  send(accessToken, 'POST', `/${id}/pay`, { payment_reference, paid_amount, note })

// Attachments need the access token, so they are fetched and shown from an
// object URL the caller must revoke.
export const fetchClaimFile = async ({ accessToken, id, attachmentId }) => {
  const response = await fetch(`${BASE}/${id}/files/${attachmentId}`, {
    method: 'GET',
    headers: { 'x-access-token': accessToken },
  })
  if (!response.ok) throw new Error('The document could not be opened.')
  const blob = await response.blob()
  return { url: URL.createObjectURL(blob), type: blob.type }
}

export const fetchClaimSettings = async ({ accessToken }) =>
  (await get(accessToken, '/admin/settings')).data
export const saveClaimSettings = ({ accessToken, settings }) =>
  send(accessToken, 'PUT', '/admin/settings', settings)
export const searchClaimUsers = async ({ accessToken, q }) =>
  (await get(accessToken, `/admin/users/search?q=${encodeURIComponent(q)}`)).data
