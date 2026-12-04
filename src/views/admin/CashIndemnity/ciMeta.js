// Labels and wording shared by the Cash Indemnity screens. The rules (which
// positions are cash, when which share is due) live on the server:
// routes/rms/CashIndemnity.js and utils/rms/cashIndemnityRules.js.

export { fmtDay, fmtMoney, fmtSize, fmtWhen, todayEat } from '../MedicalClaim/claimMeta'

export const CI_STATUS = {
  pending_check: { label: 'With HR', color: 'warning', step: 1 },
  pending_approval: { label: 'Waiting for approval', color: 'info', step: 2 },
  pending_finance: { label: 'With Finance', color: 'primary', step: 3 },
  completed: { label: 'Approved by Finance', color: 'success', step: 4 },
  returned: { label: 'Returned', color: 'danger', returned: true },
  withdrawn: { label: 'Withdrawn', color: 'secondary', step: 0 },
}

export const statusOf = (key) => CI_STATUS[key] || { label: key, color: 'secondary', step: 0 }

export const STEPS = ['Submitted', 'HR check', 'Approval', 'Finance']

// Where a returned request sits on the tracker: at the step that returned it.
export const stepOf = (r) => {
  if (r.status === 'returned') return r.last_return && r.last_return.role === 'approver' ? 2 : 1
  return statusOf(r.status).step
}

export const ROLE_LABEL = {
  employee: 'Employee',
  hr: 'HR',
  approver: 'Approver',
  finance: 'Finance',
  system: 'Portal',
}

export const ACTION_LABEL = {
  submitted: 'sent it to HR',
  resubmitted: 'fixed it and sent it again',
  checked: 'checked it',
  approved: 'approved it',
  returned: 'returned it',
  finance_approved: 'approved it for payment',
  withdrawn: 'withdrew it',
}

export const FILE_KINDS = [
  {
    key: 'release_letter',
    label: 'Release letter',
    hint: 'The letter releasing you from the cash position.',
  },
  {
    key: 'assignment_letter',
    label: 'Promotion / assignment letter',
    hint: 'The letter promoting or assigning you to your new position.',
  },
]

export const fileLabel = (kind) => (FILE_KINDS.find((f) => f.key === kind) || {}).label || kind

export const ACCEPT_ATTR =
  '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp'
export const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
export const MAX_FILE_BYTES = 5 * 1024 * 1024

// 50 -> "half", 100 -> "the full amount", 25 -> "25%".
export const shareWord = (p) => (p >= 100 ? 'the full amount' : p === 50 ? 'half' : `${p}%`)

export const monthsWord = (n) => `${n} month${n === 1 ? '' : 's'}`
export const daysWord = (n) => `${n} day${n === 1 ? '' : 's'}`

// "Half after 6 months in the new position, the full amount after 12 months."
export const rulesSentence = (rules = []) => {
  const parts = rules.map(
    (r, i) =>
      `${shareWord(r.percent)} after ${monthsWord(r.after_months)}${i === 0 ? ' in the new position' : ''}`,
  )
  if (!parts.length) return ''
  const s = parts.join(', ')
  return `${s.charAt(0).toUpperCase()}${s.slice(1)}.`
}

export const lastCash = (r) => {
  const list = r.cash_positions || []
  return list.length ? list[list.length - 1].position : ''
}

// What Finance will pay: the share due by now of the accumulated amount, less
// what earlier requests for the same move paid. Mirrors the server.
export const payableOf = (accumulated, releasePercent, paidBefore) => {
  const a = Number(String(accumulated).replace(/,/g, ''))
  if (!Number.isFinite(a) || a <= 0) return null
  const due = Math.round(a * Number(releasePercent || 0)) / 100
  return Math.max(0, Math.round((due - Number(paidBefore || 0)) * 100) / 100)
}

export const period = (from, to, fmt) => `${fmt(from)} – ${to ? fmt(to) : 'now'}`

// HRIS spells one position several ways ("CSO III- Cash", "CSO III - Cash ",
// "Customer Service Officer-II"): compare ignoring case, spacing and hyphens.
// Mirrors positionKey in utils/rms/cashIndemnityRules.js.
export const positionKey = (name) =>
  String(name == null ? '' : name)
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\s*[-–—]\s*/g, ' ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s*\(\s*/g, ' (')
    .replace(/\s*\)/g, ')')
    .replace(/\s+/g, ' ')
    .trim()
