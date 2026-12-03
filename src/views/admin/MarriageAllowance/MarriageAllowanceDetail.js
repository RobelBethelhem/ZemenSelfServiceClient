import React, { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import {
  CAlert,
  CBadge,
  CButton,
  CModal,
  CModalBody,
  CModalHeader,
  CModalTitle,
  CSpinner,
} from '@coreui/react'
import { fetchMaCertificate } from '../../../api/marriageAllowance'
import {
  ACTION_LABEL,
  ROLE_LABEL,
  STEPS,
  daysWord,
  fmtDay,
  fmtSize,
  fmtWhen,
  spouseName,
  statusOf,
  stepOf,
} from './maMeta'

// Timeline dots reuse Medical Reimbursement's colours.
const EVENT_CLASS = {
  returned: 'rejected',
  checked: 'approved',
  finance_approved: 'paid',
  auto_submitted: 'submitted',
}

// One marriage allowance request as everyone involved sees it: progress, the
// employee, the marriage, who checked and approved it, the certificate and the
// timeline.

export const StatusBadge = ({ status }) => {
  const s = statusOf(status)
  return <CBadge color={s.color}>{s.label}</CBadge>
}

const StepTracker = ({ request }) => {
  if (['withdrawn', 'cancelled', 'scheduled'].includes(request.status)) return null
  const step = stepOf(request)
  const returned = request.status === 'returned'
  return (
    <ol className="zb-mc-steps" aria-label="Progress">
      {STEPS.map((label, i) => {
        const done = request.status === 'completed' ? true : i < step
        const current = !done && i === step
        const cls = done ? 'is-done' : current ? (returned ? 'is-returned' : 'is-current') : ''
        return (
          <li key={label} className={`zb-mc-step ${cls}`}>
            {label}
          </li>
        )
      })}
    </ol>
  )
}

export const CertificatePreview = ({ accessToken, request, onClose }) => {
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!request) {
      setFile(null)
      setError('')
      return undefined
    }
    let url = null
    let cancelled = false
    setFile(null)
    setError('')
    fetchMaCertificate({ accessToken, id: request._id })
      .then((f) => {
        url = f.url
        if (cancelled) URL.revokeObjectURL(f.url)
        else setFile(f)
      })
      .catch((e) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [accessToken, request])

  const name = request && request.certificate ? request.certificate.filename : ''
  const shown = request && file

  return (
    <CModal visible={!!request} onClose={onClose} size="xl" alignment="center">
      <CModalHeader>
        <CModalTitle className="text-truncate">Marriage certificate · {name}</CModalTitle>
      </CModalHeader>
      <CModalBody>
        {error ? <CAlert color="danger">{error}</CAlert> : null}
        {request && !file && !error ? (
          <div className="text-center py-5">
            <CSpinner color="primary" />
          </div>
        ) : null}
        {shown && file.type.startsWith('image/') ? (
          <img className="zb-mc-preview-img" src={file.url} alt={name} />
        ) : null}
        {shown && !file.type.startsWith('image/') ? (
          <iframe className="zb-mc-preview" src={file.url} title={name} />
        ) : null}
        {shown ? (
          <div className="text-end mt-2">
            <a href={file.url} download={name}>
              Download
            </a>
          </div>
        ) : null}
      </CModalBody>
    </CModal>
  )
}

const Signed = ({ label, name, at }) =>
  name ? (
    <>
      <dt>{label}</dt>
      <dd>
        {name}
        <span className="zb-mc-sub">{fmtWhen(at)}</span>
      </dd>
    </>
  ) : null

const MarriageAllowanceDetail = ({ request: r, accessToken }) => {
  const [viewing, setViewing] = useState(null)
  const history = r.history || []
  const cert = r.certificate
  const marriedBeforeHire =
    r.employment_date && r.marriage_date && r.marriage_date < r.employment_date
  const previous = (r.previous || []).filter((p) => p.status === 'completed')

  return (
    <div className="zb-mc zb-ma">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <div className="zb-mc-ref fs-5">
            {r.reference_number ||
              (r.status === 'scheduled' ? `Sends on ${fmtDay(r.scheduled_for)}` : 'Not sent')}
          </div>
          <span className="zb-mc-sub">
            {r.submitted_at
              ? `Sent to HR ${fmtWhen(r.submitted_at)}`
              : `Filed ${fmtWhen(r.filed_at)}`}
          </span>
        </div>
        <StatusBadge status={r.status} />
      </div>

      <StepTracker request={r} />

      {r.status === 'scheduled' ? (
        <CAlert color="info" className="mt-3">
          The portal will send this request to HR by itself on{' '}
          <strong>{fmtDay(r.scheduled_for)}</strong>, when the {daysWord(r.required_days)} waiting
          period after the date of hire is over.
        </CAlert>
      ) : null}
      {r.status === 'returned' && r.last_return ? (
        <CAlert color="danger" className="mt-3">
          <strong>
            Returned by {r.last_return.role === 'approver' ? 'the approver' : 'HR'}
            {r.last_return.by_name ? ` (${r.last_return.by_name})` : ''}:
          </strong>{' '}
          {r.last_return.reason}
        </CAlert>
      ) : null}
      {r.status === 'completed' ? (
        <CAlert color="success" className="mt-3">
          Approved by Finance on {fmtWhen(r.finance_at)}
          {r.payment_reference ? (
            <>
              {' '}
              · payment reference <strong>{r.payment_reference}</strong>
            </>
          ) : null}
        </CAlert>
      ) : null}
      {r.status === 'cancelled' ? (
        <CAlert color="secondary" className="mt-3">
          {(history[history.length - 1] || {}).note || 'Cancelled.'}
        </CAlert>
      ) : null}
      {previous.length ? (
        <CAlert color="warning" className="mt-3 zb-ma-flag">
          This employee already received a marriage allowance:{' '}
          {previous
            .map((p) => `${p.reference_number} (married ${fmtDay(p.marriage_date)})`)
            .join(', ')}
          .
        </CAlert>
      ) : null}

      <div className="zb-mc-grid mt-3">
        <section className="zb-mc-box">
          <h3>Employee</h3>
          <dl className="zb-mc-kv">
            <dt>Name</dt>
            <dd>{r.employee_name}</dd>
            {r.employee_id ? (
              <>
                <dt>Employee ID</dt>
                <dd>{r.employee_id}</dd>
              </>
            ) : null}
            <dt>Position</dt>
            <dd>
              {r.position || '—'}
              {r.job_grade ? <span className="zb-mc-sub">Job grade {r.job_grade}</span> : null}
            </dd>
            {r.department ? (
              <>
                <dt>Department</dt>
                <dd>{r.department}</dd>
              </>
            ) : null}
            <dt>Date of hire</dt>
            <dd>
              {fmtDay(r.employment_date) || '—'}
              {r.required_days != null ? (
                <span className="zb-mc-sub">
                  {daysWord(r.required_days)} waiting period · {r.eligibility_rule}
                </span>
              ) : null}
            </dd>
          </dl>
        </section>

        <section className="zb-mc-box">
          <h3>Marriage</h3>
          <dl className="zb-mc-kv">
            <dt>Spouse</dt>
            <dd>{spouseName(r)}</dd>
            <dt>Date of marriage</dt>
            <dd>
              {fmtDay(r.marriage_date)}
              {marriedBeforeHire ? (
                <span className="zb-mc-sub text-warning">Before the date of hire</span>
              ) : null}
            </dd>
            <dt>Registered</dt>
            <dd>{fmtDay(r.registration_date)}</dd>
          </dl>
        </section>

        <section className="zb-mc-box">
          <h3>Certificate</h3>
          {cert ? (
            <div className="zb-mc-doc">
              <span
                className={`zb-mc-doc-icon${cert.mime && cert.mime.startsWith('image/') ? ' is-image' : ''}`}
              >
                {cert.mime === 'application/pdf' ? 'PDF' : 'IMG'}
              </span>
              <div className="zb-mc-doc-name">
                <div>Marriage certificate</div>
                <small>
                  {cert.filename}
                  {cert.size ? ` · ${fmtSize(cert.size)}` : ''}
                </small>
              </div>
              <CButton size="sm" color="secondary" variant="outline" onClick={() => setViewing(r)}>
                View
              </CButton>
            </div>
          ) : (
            <div className="zb-mc-sub">No certificate attached.</div>
          )}
        </section>

        {r.checked_by_name || r.approved_by_name || r.finance_by_name ? (
          <section className="zb-mc-box">
            <h3>Sign-off</h3>
            <dl className="zb-mc-kv">
              <Signed label="Checked by" name={r.checked_by_name} at={r.checked_at} />
              <Signed label="Approved by" name={r.approved_by_name} at={r.approved_at} />
              <Signed label="Finance" name={r.finance_by_name} at={r.finance_at} />
            </dl>
          </section>
        ) : null}
      </div>

      {history.length ? (
        <section className="zb-mc-box mt-3">
          <h3>Timeline</h3>
          <ol className="zb-mc-timeline">
            {history.map((h, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <li key={i} className={`zb-mc-event is-${EVENT_CLASS[h.action] || h.action}`}>
                <div>
                  <strong>{h.by_name || h.by}</strong> ({ROLE_LABEL[h.role] || h.role}){' '}
                  {ACTION_LABEL[h.action] || h.action}
                </div>
                <div className="zb-mc-event-when">{fmtWhen(h.at)}</div>
                {h.note ? <div className="zb-mc-event-note">{h.note}</div> : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <CertificatePreview
        accessToken={accessToken}
        request={viewing}
        onClose={() => setViewing(null)}
      />
    </div>
  )
}

StatusBadge.propTypes = { status: PropTypes.string }
StepTracker.propTypes = { request: PropTypes.object.isRequired }
CertificatePreview.propTypes = {
  accessToken: PropTypes.string,
  request: PropTypes.object,
  onClose: PropTypes.func.isRequired,
}
Signed.propTypes = { label: PropTypes.string, name: PropTypes.string, at: PropTypes.string }
MarriageAllowanceDetail.propTypes = {
  request: PropTypes.object.isRequired,
  accessToken: PropTypes.string,
}

export default MarriageAllowanceDetail
