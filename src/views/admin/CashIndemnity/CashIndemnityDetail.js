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
import { fetchCiFile } from '../../../api/cashIndemnity'
import {
  ACTION_LABEL,
  FILE_KINDS,
  ROLE_LABEL,
  STEPS,
  fmtDay,
  fmtMoney,
  fmtSize,
  fmtWhen,
  monthsWord,
  period,
  shareWord,
  statusOf,
  stepOf,
} from './ciMeta'

// Timeline dots reuse Medical Reimbursement's colours.
const EVENT_CLASS = {
  returned: 'rejected',
  checked: 'approved',
  finance_approved: 'paid',
}

// One cash indemnity request as everyone involved sees it: progress, the
// employee, the move out of cash, the share and the amount, the letters, who
// signed it off, the positions HRIS listed, and the timeline.

export const StatusBadge = ({ status }) => {
  const s = statusOf(status)
  return <CBadge color={s.color}>{s.label}</CBadge>
}

const StepTracker = ({ request }) => {
  if (request.status === 'withdrawn') return null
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

export const FilePreview = ({ accessToken, target, onClose }) => {
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!target) {
      setFile(null)
      setError('')
      return undefined
    }
    let url = null
    let cancelled = false
    setFile(null)
    setError('')
    fetchCiFile({ accessToken, id: target.id, kind: target.kind })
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
  }, [accessToken, target])

  const name = target ? target.filename : ''
  const shown = target && file

  return (
    <CModal visible={!!target} onClose={onClose} size="xl" alignment="center">
      <CModalHeader>
        <CModalTitle className="text-truncate">
          {target ? `${target.label} · ${name}` : ''}
        </CModalTitle>
      </CModalHeader>
      <CModalBody>
        {error ? <CAlert color="danger">{error}</CAlert> : null}
        {target && !file && !error ? (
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

export const PositionHistory = ({ positions, highlight }) => {
  const [all, setAll] = useState(false)
  const list = positions || []
  if (!list.length) return null
  const LIMIT = 6
  const shown = all ? list : list.slice(-LIMIT)
  return (
    <>
      <ol className="zb-ci-history">
        {shown.map((p, i) => (
          <li
            // eslint-disable-next-line react/no-array-index-key
            key={`${p.from}-${i}`}
            className={`${p.cash ? 'is-cash' : ''}${p.current ? ' is-current' : ''}${
              highlight && p.from === highlight ? ' is-move' : ''
            }`}
          >
            <span className="zb-ci-history-name">
              {p.position || '—'}
              {p.cash ? <span className="zb-ci-tag is-cash">Cash</span> : null}
              {p.current ? <span className="zb-ci-tag">Current</span> : null}
              {highlight && p.from === highlight && !p.current ? (
                <span className="zb-ci-tag is-move">Moved here</span>
              ) : null}
            </span>
            <span className="zb-ci-history-when">{period(p.from, p.to, fmtDay)}</span>
          </li>
        ))}
      </ol>
      {list.length > LIMIT ? (
        <CButton size="sm" color="link" className="px-0" onClick={() => setAll((v) => !v)}>
          {all ? 'Show the latest only' : `Show all ${list.length} positions`}
        </CButton>
      ) : null}
    </>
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

const CashIndemnityDetail = ({ request: r, accessToken }) => {
  const [viewing, setViewing] = useState(null)
  const [showHistory, setShowHistory] = useState(false)
  const history = r.history || []
  const cashPosts = r.cash_positions || []
  const earlier = (r.previous || []).filter((p) => p.status === 'completed')

  return (
    <div className="zb-mc zb-ma zb-ci">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <div className="zb-mc-ref fs-5">{r.reference_number}</div>
          <span className="zb-mc-sub">Sent to HR {fmtWhen(r.submitted_at || r.filed_at)}</span>
        </div>
        <StatusBadge status={r.status} />
      </div>

      <StepTracker request={r} />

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
          Approved by Finance on {fmtWhen(r.finance_at)}:{' '}
          <strong>ETB {fmtMoney(r.payable_amount)}</strong>
          {r.payment_reference ? (
            <>
              {' '}
              · payment reference <strong>{r.payment_reference}</strong>
            </>
          ) : null}
        </CAlert>
      ) : null}
      {earlier.length ? (
        <CAlert color="info" className="mt-3 zb-ma-flag">
          Earlier cash indemnity paid to this employee:{' '}
          {earlier
            .map(
              (p) =>
                `${p.reference_number} (${p.request_percent}%${
                  p.payable_amount != null ? `, ETB ${fmtMoney(p.payable_amount)}` : ''
                })`,
            )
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
          </dl>
        </section>

        <section className="zb-mc-box">
          <h3>Move out of cash</h3>
          <dl className="zb-mc-kv">
            <dt>Cash position{cashPosts.length === 1 ? '' : 's'}</dt>
            <dd>
              {cashPosts.map((p, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <div key={i}>
                  {p.position}
                  <span className="zb-mc-sub">{period(p.from, p.to, fmtDay)}</span>
                </div>
              ))}
              {r.cash_months != null ? (
                <span className="zb-mc-sub">{monthsWord(r.cash_months)} in cash in all</span>
              ) : null}
            </dd>
            <dt>New position</dt>
            <dd>
              {r.new_position}
              <span className="zb-mc-sub">
                From {fmtDay(r.new_position_from)}
                {r.months_in_new != null
                  ? ` · ${monthsWord(r.months_in_new)} served when filed`
                  : ''}
              </span>
            </dd>
          </dl>
        </section>

        <section className="zb-mc-box">
          <h3>Amount</h3>
          <dl className="zb-mc-kv">
            <dt>Share</dt>
            <dd>
              {r.request_percent}% — {shareWord(r.request_percent)}
              <span className="zb-mc-sub">
                {r.release_rule}
                {r.paid_percent_before ? ` · ${r.paid_percent_before}% paid before` : ''}
              </span>
            </dd>
            <dt>Accumulated</dt>
            <dd>
              {r.accumulated_amount != null ? (
                `ETB ${fmtMoney(r.accumulated_amount)}`
              ) : (
                <span className="text-medium-emphasis">Finance enters it when approving</span>
              )}
            </dd>
            {r.paid_amount_before ? (
              <>
                <dt>Paid before</dt>
                <dd>ETB {fmtMoney(r.paid_amount_before)}</dd>
              </>
            ) : null}
            {r.payable_amount != null && r.status === 'completed' ? (
              <>
                <dt>To pay</dt>
                <dd>
                  <strong>ETB {fmtMoney(r.payable_amount)}</strong>
                </dd>
              </>
            ) : null}
          </dl>
        </section>

        <section className="zb-mc-box">
          <h3>Letters</h3>
          {FILE_KINDS.map((k) => {
            const f = r[k.key]
            return f ? (
              <div className="zb-mc-doc mb-2" key={k.key}>
                <span
                  className={`zb-mc-doc-icon${f.mime && f.mime.startsWith('image/') ? ' is-image' : ''}`}
                >
                  {f.mime === 'application/pdf' ? 'PDF' : 'IMG'}
                </span>
                <div className="zb-mc-doc-name">
                  <div>{k.label}</div>
                  <small>
                    {f.filename}
                    {f.size ? ` · ${fmtSize(f.size)}` : ''}
                  </small>
                </div>
                <CButton
                  size="sm"
                  color="secondary"
                  variant="outline"
                  onClick={() =>
                    setViewing({ id: r._id, kind: k.key, label: k.label, filename: f.filename })
                  }
                >
                  View
                </CButton>
              </div>
            ) : (
              <div className="zb-mc-sub mb-2" key={k.key}>
                No {k.label.toLowerCase()} attached.
              </div>
            )
          })}
          {r.employee_note ? (
            <div className="zb-mc-sub mt-2">
              <strong>Employee&apos;s note:</strong> {r.employee_note}
            </div>
          ) : null}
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

      {(r.position_history || []).length ? (
        <section className="zb-mc-box mt-3">
          <div className="d-flex align-items-center justify-content-between">
            <h3 className="mb-0">Positions in HRIS when filed</h3>
            <CButton size="sm" color="link" onClick={() => setShowHistory((v) => !v)}>
              {showHistory ? 'Hide' : `Show ${r.position_history.length}`}
            </CButton>
          </div>
          {showHistory ? (
            <div className="mt-2">
              <PositionHistory
                positions={r.position_history.map((p, i, all) => ({
                  ...p,
                  current: i === all.length - 1,
                }))}
                highlight={r.new_position_from}
              />
            </div>
          ) : null}
        </section>
      ) : null}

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

      <FilePreview accessToken={accessToken} target={viewing} onClose={() => setViewing(null)} />
    </div>
  )
}

StatusBadge.propTypes = { status: PropTypes.string }
StepTracker.propTypes = { request: PropTypes.object.isRequired }
FilePreview.propTypes = {
  accessToken: PropTypes.string,
  target: PropTypes.object,
  onClose: PropTypes.func.isRequired,
}
PositionHistory.propTypes = { positions: PropTypes.array, highlight: PropTypes.string }
Signed.propTypes = { label: PropTypes.string, name: PropTypes.string, at: PropTypes.string }
CashIndemnityDetail.propTypes = {
  request: PropTypes.object.isRequired,
  accessToken: PropTypes.string,
}

export default CashIndemnityDetail
