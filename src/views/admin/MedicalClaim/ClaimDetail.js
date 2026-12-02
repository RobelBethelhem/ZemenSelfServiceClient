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
import { fetchClaimFile } from '../../../api/medicalClaim'
import {
  ACTION_LABEL,
  ROLE_LABEL,
  STEPS,
  beneficiaryLabel,
  documentLabel,
  fmtDay,
  fmtMoney,
  fmtSize,
  fmtWhen,
  serviceLabel,
  statusOf,
} from './claimMeta'

// One claim as everyone involved sees it: progress, who was treated, amounts,
// documents (viewed in place — they need the access token) and the timeline.

export const StatusBadge = ({ status }) => {
  const s = statusOf(status)
  return <CBadge color={s.color}>{s.label}</CBadge>
}

const StepTracker = ({ status }) => {
  const s = statusOf(status)
  if (status === 'withdrawn') return null
  return (
    <ol className="zb-mc-steps" aria-label="Progress">
      {STEPS.map((label, i) => {
        const done = status === 'paid' ? true : i < s.step
        const current = !done && i === s.step
        const cls = done ? 'is-done' : current ? (s.returned ? 'is-returned' : 'is-current') : ''
        return (
          <li key={label} className={`zb-mc-step ${cls}`}>
            {label}
          </li>
        )
      })}
    </ol>
  )
}

const DocumentPreview = ({ accessToken, claimId, attachment, onClose }) => {
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!attachment) {
      // Closed: drop the file too — its object URL is revoked below.
      setFile(null)
      setError('')
      return undefined
    }
    let url = null
    let cancelled = false
    setFile(null)
    setError('')
    fetchClaimFile({ accessToken, id: claimId, attachmentId: attachment._id })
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
  }, [accessToken, claimId, attachment])

  // The modal keeps rendering through its closing animation after
  // `attachment` is cleared, so nothing below may assume it is set.
  const name = attachment ? attachment.filename : ''
  const shown = attachment && file

  return (
    <CModal visible={!!attachment} onClose={onClose} size="xl" alignment="center">
      <CModalHeader>
        <CModalTitle className="text-truncate">
          {attachment ? `${documentLabel(attachment.kind)} · ${attachment.filename}` : ''}
        </CModalTitle>
      </CModalHeader>
      <CModalBody>
        {error ? <CAlert color="danger">{error}</CAlert> : null}
        {attachment && !file && !error ? (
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

const ClaimDetail = ({ claim, accessToken }) => {
  const [viewing, setViewing] = useState(null)
  const s = statusOf(claim.status)
  const history = claim.history || []

  return (
    <div className="zb-mc">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <div className="zb-mc-ref fs-5">{claim.reference_number}</div>
          <span className="zb-mc-sub">Submitted {fmtWhen(claim.submitted_at)}</span>
        </div>
        <StatusBadge status={claim.status} />
      </div>

      <StepTracker status={claim.status} />

      {s.returned && claim.last_rejection ? (
        <CAlert color="danger" className="mt-3">
          <strong>
            Returned by {claim.last_rejection.role === 'director' ? 'the director' : 'HR'}
            {claim.last_rejection.by_name ? ` (${claim.last_rejection.by_name})` : ''}:
          </strong>{' '}
          {claim.last_rejection.reason}
        </CAlert>
      ) : null}

      {claim.status === 'paid' ? (
        <CAlert color="success" className="mt-3">
          Paid ETB {fmtMoney(claim.paid_amount)} on {fmtWhen(claim.paid_at)} · reference{' '}
          <strong>{claim.payment_reference}</strong>
        </CAlert>
      ) : null}

      <div className="zb-mc-grid mt-3">
        <section className="zb-mc-box">
          <h3>Employee</h3>
          <dl className="zb-mc-kv">
            <dt>Name</dt>
            <dd>{claim.employee_name}</dd>
            {claim.employee_id ? (
              <>
                <dt>Employee ID</dt>
                <dd>{claim.employee_id}</dd>
              </>
            ) : null}
            {claim.department ? (
              <>
                <dt>Department</dt>
                <dd>{claim.department}</dd>
              </>
            ) : null}
            <dt>Patient</dt>
            <dd>{beneficiaryLabel(claim)}</dd>
          </dl>
        </section>

        <section className="zb-mc-box">
          <h3>Amount</h3>
          <div className="zb-mc-amount">
            ETB {fmtMoney(claim.amount_reimbursable)} <small>to refund</small>
          </div>
          <div className="zb-mc-sub">
            {claim.coverage_pct}% of ETB {fmtMoney(claim.amount_claimed)} paid
          </div>
        </section>

        <section className="zb-mc-box">
          <h3>Treatment</h3>
          <dl className="zb-mc-kv">
            <dt>Date</dt>
            <dd>{fmtDay(claim.service_date)}</dd>
            <dt>Where</dt>
            <dd>{claim.facility_name}</dd>
            <dt>Paid for</dt>
            <dd>{(claim.services || []).map(serviceLabel).join(', ')}</dd>
            {claim.description ? (
              <>
                <dt>Notes</dt>
                <dd>{claim.description}</dd>
              </>
            ) : null}
          </dl>
        </section>

        <section className="zb-mc-box">
          <h3>Documents ({(claim.attachments || []).length})</h3>
          <div className="zb-mc-docs">
            {(claim.attachments || []).map((a) => (
              <div className="zb-mc-doc" key={a._id}>
                <span
                  className={`zb-mc-doc-icon${a.mime && a.mime.startsWith('image/') ? ' is-image' : ''}`}
                >
                  {a.mime === 'application/pdf' ? 'PDF' : 'IMG'}
                </span>
                <div className="zb-mc-doc-name">
                  <div>{documentLabel(a.kind)}</div>
                  <small>
                    {a.filename}
                    {a.size ? ` · ${fmtSize(a.size)}` : ''}
                  </small>
                </div>
                <CButton
                  size="sm"
                  color="secondary"
                  variant="outline"
                  onClick={() => setViewing(a)}
                >
                  View
                </CButton>
              </div>
            ))}
          </div>
        </section>
      </div>

      {history.length ? (
        <section className="zb-mc-box mt-3">
          <h3>Timeline</h3>
          <ol className="zb-mc-timeline">
            {history.map((h, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <li key={i} className={`zb-mc-event is-${h.action}`}>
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

      <DocumentPreview
        accessToken={accessToken}
        claimId={claim._id}
        attachment={viewing}
        onClose={() => setViewing(null)}
      />
    </div>
  )
}

StatusBadge.propTypes = { status: PropTypes.string }
StepTracker.propTypes = { status: PropTypes.string }
DocumentPreview.propTypes = {
  accessToken: PropTypes.string,
  claimId: PropTypes.string,
  attachment: PropTypes.object,
  onClose: PropTypes.func.isRequired,
}
ClaimDetail.propTypes = {
  claim: PropTypes.object.isRequired,
  accessToken: PropTypes.string,
}

export default ClaimDetail
