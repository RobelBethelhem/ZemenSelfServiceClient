// Labels and rules shared by the Medical Reimbursement screens. The document
// rules mirror requiredAttachmentKinds in models/rms/MedicalClaim.js — the
// server refuses a claim that misses one, whatever this file says.

export const CLAIM_STATUS = {
  pending_hr: { label: 'With HR', color: 'warning', step: 1 },
  rejected_hr: { label: 'Returned by HR', color: 'danger', step: 1, returned: true },
  pending_director: { label: 'With the director', color: 'info', step: 2 },
  rejected_director: {
    label: 'Returned by the director',
    color: 'danger',
    step: 2,
    returned: true,
  },
  pending_finance: { label: 'Approved · awaiting payment', color: 'primary', step: 3 },
  paid: { label: 'Paid', color: 'success', step: 4 },
  withdrawn: { label: 'Withdrawn', color: 'secondary', step: 0 },
}

export const statusOf = (key) => CLAIM_STATUS[key] || { label: key, color: 'secondary', step: 0 }

export const STEPS = ['Submitted', 'HR review', 'Director approval', 'Finance payment']

export const BENEFICIARIES = [
  { key: 'self', label: 'Myself' },
  { key: 'spouse', label: 'My spouse' },
  { key: 'child', label: 'My child' },
]

export const beneficiaryLabel = (claim) => {
  if (!claim) return ''
  if (claim.beneficiary === 'self') return 'Self'
  const who = claim.beneficiary === 'spouse' ? 'Spouse' : 'Child'
  return claim.beneficiary_name ? `${who} · ${claim.beneficiary_name}` : who
}

export const SERVICES = [
  { key: 'consultation', label: 'Diagnosis / consultation' },
  { key: 'medicine', label: 'Medicine from a pharmacy' },
  { key: 'laboratory', label: 'Laboratory test' },
  { key: 'ultrasound', label: 'Ultrasound' },
  { key: 'other', label: 'Other examination' },
]

export const serviceLabel = (key) => (SERVICES.find((s) => s.key === key) || {}).label || key

export const DOCUMENTS = [
  { key: 'receipt', label: 'Receipt(s)', hint: 'Every receipt you paid, readable.' },
  {
    key: 'medical_certificate',
    label: 'Medical certificate',
    hint: 'From the doctor or health facility.',
  },
  {
    key: 'prescription',
    label: 'Prescription',
    hint: 'Needed because you bought medicine.',
    when: 'medicine',
  },
  {
    key: 'lab_request',
    label: 'Laboratory request form',
    hint: 'Needed because you had a laboratory test.',
    when: 'laboratory',
  },
  {
    key: 'ultrasound_request',
    label: 'Ultrasound request form',
    hint: 'Needed because you had an ultrasound.',
    when: 'ultrasound',
  },
  { key: 'other', label: 'Other supporting document', hint: 'Optional.', optional: true },
]

export const documentLabel = (key) => (DOCUMENTS.find((d) => d.key === key) || {}).label || key

export const requiredKinds = (services = []) => [
  'receipt',
  'medical_certificate',
  ...(services.includes('medicine') ? ['prescription'] : []),
  ...(services.includes('laboratory') ? ['lab_request'] : []),
  ...(services.includes('ultrasound') ? ['ultrasound_request'] : []),
]

// The rows the form shows: always-required ones, the ones the ticked services
// call for, and the optional "other".
export const documentsFor = (services = []) =>
  DOCUMENTS.filter((d) => !d.when || services.includes(d.when))

export const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
export const ACCEPT_ATTR =
  '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp'
export const MAX_FILE_BYTES = 5 * 1024 * 1024
export const MAX_FILES_PER_SEND = 8
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024

export const ROLE_LABEL = {
  employee: 'Employee',
  hr: 'HR',
  director: 'Director',
  finance: 'Finance',
}
export const ACTION_LABEL = {
  submitted: 'submitted the claim',
  resubmitted: 'amended and sent it again',
  approved: 'approved',
  rejected: 'returned it',
  paid: 'recorded the payment',
  withdrawn: 'withdrew the claim',
}

// --- formatting ---------------------------------------------------------------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const fmtMoney = (n) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// 'YYYY-MM-DD' formatted by hand so no timezone moves it a day.
export const fmtDay = (day) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(day || ''))
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : ''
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

export const fmtWhen = (iso) => (iso ? whenFormat.format(new Date(iso)) : '')

export const fmtSize = (bytes) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`

export const todayEat = () => new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10)
