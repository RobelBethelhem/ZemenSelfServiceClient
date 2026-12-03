import React, { useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { CAlert, CButton, CCol, CFormInput, CFormLabel, CRow, CSpinner } from '@coreui/react'
import { submitMa } from '../../../api/marriageAllowance'
import {
  ACCEPTED_TYPES,
  ACCEPT_ATTR,
  MAX_FILE_BYTES,
  daysWord,
  fmtDay,
  fmtSize,
  todayEat,
} from './maMeta'

// New request, or fix-and-resend of a returned one (`request` given). Before
// the waiting period after hire is over the employee is told how many days
// are left and asked whether the portal should send it by itself on the first
// eligible day; "Yes" files it as scheduled.

const NAME_FIELDS = [
  { key: 'spouse_first_name', label: 'First name' },
  { key: 'spouse_middle_name', label: "Middle name (father's name)" },
  { key: 'spouse_last_name', label: "Last name (grandfather's name)" },
]

const NAME_RX = /^[\p{L}\p{M}][\p{L}\p{M}\s.'-]*$/u

const MarriageAllowanceForm = ({ accessToken, me, request, onDone, onCancel }) => {
  const amend = !!request
  const today = (me && me.today) || todayEat()
  const rules = (me && me.rules) || { window_months: 6 }
  const eligibility = (me && me.eligibility) || { known: false }

  const [fields, setFields] = useState(() => ({
    spouse_first_name: amend ? request.spouse_first_name : '',
    spouse_middle_name: amend ? request.spouse_middle_name : '',
    spouse_last_name: amend ? request.spouse_last_name : '',
    marriage_date: amend ? request.marriage_date : '',
    registration_date: amend ? request.registration_date : '',
  }))
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(null) // not yet eligible: { days_left, eligible_on, ... }
  const fileInput = useRef(null)

  const set = (key) => (e) => setFields((f) => ({ ...f, [key]: e.target.value }))

  const pickFile = (picked) => {
    setError('')
    if (!picked) return
    if (!ACCEPTED_TYPES.includes(picked.type)) {
      setError(`"${picked.name}" is not a PDF, JPG, PNG or WEBP file.`)
      return
    }
    if (picked.size > MAX_FILE_BYTES) {
      setError('The certificate must be 5 MB or smaller.')
      return
    }
    setFile(picked)
  }

  // The server checks everything again; this only saves a round trip.
  const problem = () => {
    for (const f of NAME_FIELDS) {
      const v = fields[f.key].trim()
      if (!v) return `Please write your spouse's ${f.label.toLowerCase()}.`
      if (!NAME_RX.test(v))
        return `Your spouse's ${f.label.toLowerCase()} can only contain letters.`
    }
    if (!fields.marriage_date) return 'Please give the date of marriage.'
    if (fields.marriage_date > today) return 'The date of marriage cannot be in the future.'
    if (
      !amend &&
      rules.earliest_marriage_date &&
      fields.marriage_date < rules.earliest_marriage_date
    ) {
      return `The marriage allowance must be requested within ${rules.window_months} months of the marriage. A marriage before ${fmtDay(rules.earliest_marriage_date)} is no longer eligible.`
    }
    if (!fields.registration_date) return 'Please give the date the marriage was registered.'
    if (fields.registration_date > today) return 'The registration date cannot be in the future.'
    if (fields.registration_date < fields.marriage_date) {
      return 'The registration date cannot be before the date of marriage.'
    }
    if (!amend && !file) return 'Please attach the marriage certificate (PDF or a photo).'
    return ''
  }

  const send = async (schedule) => {
    const why = problem()
    if (why) {
      setError(why)
      return
    }
    if (!amend && !schedule && eligibility.known && !eligibility.eligible) {
      setConfirm(eligibility)
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await submitMa({
        accessToken,
        id: amend ? request._id : undefined,
        fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, String(v).trim()])),
        file,
        schedule,
      })
      onDone(result.message)
    } catch (e) {
      if (e.code === 'not_eligible' && e.data) setConfirm(e.data)
      else setError(e.message || 'The request could not be sent.')
    } finally {
      setBusy(false)
    }
  }

  if (confirm) {
    return (
      <div className="zb-ma">
        <div className="zb-ma-schedule" role="alertdialog" aria-labelledby="ma-wait-title">
          <h3 id="ma-wait-title">
            You have {daysWord(confirm.days_left)} left before you can send this
          </h3>
          <p className="mb-2">
            The marriage allowance can be requested {daysWord(confirm.required_days)} after your
            date of hire ({fmtDay(confirm.employment_date)}). Please send it again on or after{' '}
            <strong>{fmtDay(confirm.eligible_on)}</strong>.
          </p>
          <p className="mb-3">
            Or the portal can keep your request and send it to HR by itself on{' '}
            <strong>{fmtDay(confirm.eligible_on)}</strong>. Do you want it sent automatically?
          </p>
          {error ? (
            <CAlert color="danger" className="py-2">
              {error}
            </CAlert>
          ) : null}
          <div className="d-flex flex-wrap justify-content-end gap-2">
            <CButton
              color="secondary"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirm(null)}
            >
              No, I will send it later
            </CButton>
            <CButton color="danger" disabled={busy} onClick={() => send(true)}>
              {busy ? <CSpinner size="sm" className="me-2" /> : null}
              Yes, send it automatically on {fmtDay(confirm.eligible_on)}
            </CButton>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="zb-ma">
      {amend && request.last_return ? (
        <CAlert color="danger" className="py-2">
          <strong>Returned:</strong> {request.last_return.reason}
        </CAlert>
      ) : null}

      <h3 className="h6 mb-2">Your spouse</h3>
      <CRow className="g-3 mb-3">
        {NAME_FIELDS.map((f) => (
          <CCol md={4} key={f.key}>
            <CFormLabel htmlFor={`ma-${f.key}`} className="small mb-1">
              {f.label}
            </CFormLabel>
            <CFormInput
              id={`ma-${f.key}`}
              value={fields[f.key]}
              maxLength={60}
              autoComplete="off"
              onChange={set(f.key)}
            />
          </CCol>
        ))}
      </CRow>

      <h3 className="h6 mb-2">The marriage</h3>
      <CRow className="g-3 mb-1">
        <CCol md={6}>
          <CFormLabel htmlFor="ma-marriage-date" className="small mb-1">
            Date of marriage
          </CFormLabel>
          <CFormInput
            id="ma-marriage-date"
            type="date"
            value={fields.marriage_date}
            min={amend ? undefined : rules.earliest_marriage_date}
            max={today}
            onChange={set('marriage_date')}
          />
        </CCol>
        <CCol md={6}>
          <CFormLabel htmlFor="ma-registration-date" className="small mb-1">
            Date the marriage was registered
          </CFormLabel>
          <CFormInput
            id="ma-registration-date"
            type="date"
            value={fields.registration_date}
            min={fields.marriage_date || undefined}
            max={today}
            onChange={set('registration_date')}
          />
        </CCol>
      </CRow>
      <p className="small text-medium-emphasis mb-3">
        The allowance must be requested within {rules.window_months} months of the marriage.
      </p>

      <h3 className="h6 mb-2">Marriage certificate</h3>
      <div className={`zb-mc-upload mb-3${file || amend ? ' is-ok' : ' is-missing'}`}>
        <div className="zb-mc-upload-head">
          <div>
            <strong>Certificate</strong>
            <small>
              {amend
                ? `Keep the current one (${request.certificate ? request.certificate.filename : 'none'}) or attach a new one.`
                : 'A PDF or a clear photo (JPG, PNG, WEBP), up to 5 MB.'}
            </small>
          </div>
          <CButton
            size="sm"
            color="secondary"
            variant="outline"
            onClick={() => fileInput.current && fileInput.current.click()}
          >
            {file ? 'Change file' : amend ? 'Replace file' : '+ Attach file'}
          </CButton>
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPT_ATTR}
            hidden
            onChange={(e) => {
              pickFile((e.target.files || [])[0])
              e.target.value = ''
            }}
          />
        </div>
        {file ? (
          <div className="zb-mc-chip-files">
            <span className="zb-mc-file">
              <span title={file.name}>
                {file.name} · {fmtSize(file.size)}
              </span>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => setFile(null)}
              >
                ×
              </button>
            </span>
          </div>
        ) : null}
      </div>

      {!amend && eligibility.known && !eligibility.eligible ? (
        <CAlert color="warning" className="py-2 small">
          You have {daysWord(eligibility.days_left)} left of your waiting period. When you press
          Send you can choose to have the portal send it on {fmtDay(eligibility.eligible_on)}.
        </CAlert>
      ) : null}
      {error ? (
        <CAlert color="danger" className="py-2">
          {error}
        </CAlert>
      ) : null}

      <div className="d-flex justify-content-end gap-2">
        <CButton color="secondary" variant="outline" disabled={busy} onClick={onCancel}>
          Cancel
        </CButton>
        <CButton color="danger" disabled={busy} onClick={() => send(false)}>
          {busy ? <CSpinner size="sm" className="me-2" /> : null}
          {amend ? 'Send to HR again' : 'Send to HR'}
        </CButton>
      </div>
    </div>
  )
}

MarriageAllowanceForm.propTypes = {
  accessToken: PropTypes.string,
  me: PropTypes.object,
  request: PropTypes.object,
  onDone: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
}

export default MarriageAllowanceForm
