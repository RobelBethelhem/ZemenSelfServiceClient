// Labels and wording shared by the Marriage Allowance screens. The rules
// themselves (waiting period, marriage date window) live on the server:
// routes/rms/MarriageAllowance.js and utils/rms/marriageAllowanceRules.js.

export { fmtDay, fmtSize, fmtWhen, todayEat } from '../MedicalClaim/claimMeta'

export const MA_STATUS = {
  scheduled: { label: 'Scheduled', color: 'secondary', step: 0 },
  pending_check: { label: 'With HR', color: 'warning', step: 1 },
  pending_approval: { label: 'Waiting for approval', color: 'info', step: 2 },
  pending_finance: { label: 'With Finance', color: 'primary', step: 3 },
  completed: { label: 'Approved by Finance', color: 'success', step: 4 },
  returned: { label: 'Returned', color: 'danger', returned: true },
  withdrawn: { label: 'Withdrawn', color: 'secondary', step: 0 },
  cancelled: { label: 'Cancelled', color: 'secondary', step: 0 },
}

export const statusOf = (key) => MA_STATUS[key] || { label: key, color: 'secondary', step: 0 }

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
  scheduled: 'scheduled it to be sent automatically',
  submitted: 'sent it to HR',
  auto_submitted: 'sent it to HR automatically',
  resubmitted: 'fixed it and sent it again',
  checked: 'checked it',
  approved: 'approved it',
  returned: 'returned it',
  finance_approved: 'approved it for payment',
  withdrawn: 'withdrew it',
  cancelled: 'cancelled it',
}

export const ACCEPT_ATTR =
  '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp'
export const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
export const MAX_FILE_BYTES = 5 * 1024 * 1024

export const spouseName = (r) =>
  [r.spouse_first_name, r.spouse_middle_name, r.spouse_last_name].filter(Boolean).join(' ')

// How the letter refers to the employee and the spouse. HRIS gives
// 'Male' / 'Female'; anything else keeps both forms.
export const wordsFor = (gender) => {
  if (gender === 'Female') return { title: 'W/ro', pronoun: 'she', spouseTitle: 'Ato' }
  if (gender === 'Male') return { title: 'Ato', pronoun: 'he', spouseTitle: 'Woy.' }
  return { title: 'Ato/W/ro', pronoun: 'he/she', spouseTitle: 'Woy./Ato' }
}

const LONG_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

// 'YYYY-MM-DD' -> 'August 05, 2026' (the letter's style), by hand so no
// timezone moves it.
export const fmtLetterDay = (day) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(day || ''))
  return m ? `${LONG_MONTHS[Number(m[2]) - 1]} ${m[3]}, ${m[1]}` : ''
}

// An instant -> its Addis Ababa calendar day 'YYYY-MM-DD'.
export const eatDayOf = (iso) =>
  iso ? new Date(new Date(iso).getTime() + 3 * 3600 * 1000).toISOString().slice(0, 10) : ''

export const daysWord = (n) => `${n} day${n === 1 ? '' : 's'}`
