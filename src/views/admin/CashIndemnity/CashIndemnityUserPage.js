import React, { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { useSelector } from 'react-redux'
import {
  CAlert,
  CButton,
  CCard,
  CCardBody,
  CModal,
  CModalBody,
  CModalFooter,
  CModalHeader,
  CModalTitle,
  CSpinner,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
} from '@coreui/react'
import { fetchCi, fetchCiMe, fetchMyCi, withdrawCi } from '../../../api/cashIndemnity'
import CashIndemnityDetail, { PositionHistory, StatusBadge } from './CashIndemnityDetail'
import CashIndemnityForm from './CashIndemnityForm'
import { refreshCiContext } from './ciContext'
import { fmtMoney, fmtWhen, lastCash, rulesSentence } from './ciMeta'
import '../MedicalClaim/medicalClaim.css'
import '../MarriageAllowance/marriageAllowance.css'
import './cashIndemnity.css'

// The employee's side of the cash indemnity: their HRIS details and positions,
// whether they moved out of cash and which share is due, the request form, and
// their requests.

const EmployeeCard = ({ state, onRetry }) => {
  if (state.loading) {
    return (
      <div className="zb-mc-me is-loading">
        <CSpinner size="sm" /> Reading your details from HRIS…
      </div>
    )
  }
  if (state.error) {
    return (
      <CAlert color={state.status === 404 ? 'danger' : 'warning'} className="d-flex gap-2">
        <div className="flex-grow-1">{state.error}</div>
        {state.status === 404 ? null : (
          <CButton size="sm" color="secondary" variant="outline" onClick={onRetry}>
            Try again
          </CButton>
        )}
      </CAlert>
    )
  }
  const e = state.data.employee
  return (
    <section className="zb-mc-me" aria-label="Employee details from HRIS">
      <div className="zb-mc-me-head">
        <span>Employee</span>
        <span className="zb-mc-me-src">From HRIS</span>
      </div>
      <dl>
        <div>
          <dt>Full name</dt>
          <dd>{e.name}</dd>
        </div>
        <div>
          <dt>Employee ID</dt>
          <dd>{e.employee_id || '—'}</dd>
        </div>
        <div>
          <dt>Current position</dt>
          <dd>{e.position || '—'}</dd>
        </div>
        <div>
          <dt>Job grade</dt>
          <dd>{e.job_grade || '—'}</dd>
        </div>
        <div>
          <dt>Department</dt>
          <dd>{e.department || '—'}</dd>
        </div>
      </dl>
    </section>
  )
}

// Where the employee stands, in one panel. The server writes the sentence.
const Standing = ({ data }) => {
  const s = data.standing
  if (data.employee.terminated) {
    return <CAlert color="danger">HRIS shows you have left the bank.</CAlert>
  }
  if (s.code === 'ok') {
    return (
      <div className="zb-ma-elig is-ok mb-3">
        <div className="zb-ma-elig-count">
          <strong>{s.request_percent}%</strong>
          <small>due now</small>
        </div>
        <div>
          <strong>
            {data.active
              ? 'Your request for this share is in progress.'
              : 'You can request your cash indemnity.'}
          </strong>
          <div className="small text-medium-emphasis">{s.message}</div>
        </div>
      </div>
    )
  }
  if (s.code === 'too_early' || (s.code === 'nothing_due' && s.next_release)) {
    const left = s.code === 'too_early' ? s.days_left : s.next_release.days_left
    return (
      <div className="zb-ma-elig mb-3">
        <div className="zb-ma-elig-count">
          <strong>{left}</strong>
          <small>{left === 1 ? 'day left' : 'days left'}</small>
        </div>
        <div>
          <strong>
            {s.code === 'too_early'
              ? 'Not yet — the first part is not due.'
              : 'Nothing more due yet.'}
          </strong>
          <div className="small text-medium-emphasis">{s.message}</div>
        </div>
      </div>
    )
  }
  return (
    <CAlert color={s.code === 'nothing_due' ? 'success' : 'secondary'} className="mb-3">
      {s.message}
    </CAlert>
  )
}

const CashIndemnityUserPage = () => {
  const accessToken = useSelector((s) => s.user.accessToken)

  const [me, setMe] = useState({ loading: true })
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [formFor, setFormFor] = useState(null) // { request? } while the form is open
  const [open, setOpen] = useState(null)
  const [withdrawing, setWithdrawing] = useState(false)

  const loadMe = useCallback(async () => {
    setMe({ loading: true })
    try {
      setMe({ data: await fetchCiMe({ accessToken }) })
    } catch (e) {
      setMe({ error: e.message || 'Your details could not be read from HRIS.', status: e.status })
    }
  }, [accessToken])

  const loadRows = useCallback(async () => {
    setLoading(true)
    try {
      setRows(await fetchMyCi({ accessToken }))
    } catch (e) {
      setError(e.message || 'Your requests could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [accessToken])

  useEffect(() => {
    loadMe()
    loadRows()
  }, [loadMe, loadRows])

  const openRequest = async (id) => {
    try {
      setOpen(await fetchCi({ accessToken, id }))
    } catch (e) {
      setError(e.message)
    }
  }

  const onSaved = (message) => {
    setFormFor(null)
    setOpen(null)
    setNotice(message || 'Your request has been sent to HR.')
    loadMe()
    loadRows()
    refreshCiContext(accessToken)
  }

  const doWithdraw = async () => {
    if (!open) return
    setWithdrawing(true)
    try {
      const result = await withdrawCi({ accessToken, id: open._id })
      setOpen(null)
      setNotice(result.message)
      loadMe()
      loadRows()
    } catch (e) {
      setError(e.message)
    } finally {
      setWithdrawing(false)
    }
  }

  const data = me.data
  const active = data && data.active
  const canRequest = data && !active && !data.employee.terminated && data.standing.can_request
  const canAmend = open && open.status === 'returned'
  const canWithdraw = open && ['pending_check', 'returned'].includes(open.status)
  const rules = data ? rulesSentence(data.rules.release_rules) : ''

  return (
    <div className="zb-mc zb-ma zb-ci">
      <section className="zb-mc-hero">
        <div>
          <h1>Cash Indemnity</h1>
          <p>
            Moved from a cash position to a non-cash one? Request the cash indemnity you accumulated
            while handling cash. HR checks it, it is approved, and Finance pays it.
            {rules ? ` ${rules}` : ''}
          </p>
        </div>
        <CButton color="light" size="lg" disabled={!canRequest} onClick={() => setFormFor({})}>
          + Request cash indemnity
        </CButton>
      </section>

      {notice ? (
        <CAlert color="success" dismissible onClose={() => setNotice('')}>
          {notice}
        </CAlert>
      ) : null}
      {error ? (
        <CAlert color="danger" dismissible onClose={() => setError('')}>
          {error}
        </CAlert>
      ) : null}

      <EmployeeCard state={me} onRetry={loadMe} />
      {data ? <Standing data={data} /> : null}

      {active ? (
        <CAlert
          color="info"
          className="d-flex flex-wrap align-items-center justify-content-between gap-2"
        >
          <span>
            {active.status === 'returned' ? (
              <>
                Your request <strong>{active.reference_number}</strong> was returned to you. Fix it
                and send it again.
              </>
            ) : (
              <>
                Your request <strong>{active.reference_number}</strong> is in progress.
              </>
            )}
          </span>
          <CButton size="sm" color="info" variant="outline" onClick={() => openRequest(active._id)}>
            View
          </CButton>
        </CAlert>
      ) : null}

      {data && (data.standing.history || []).length ? (
        <CCard className="mb-3">
          <CCardBody>
            <h2 className="h6 mb-1">Your positions in HRIS</h2>
            <p className="small text-medium-emphasis mb-2">
              The positions marked <span className="zb-ci-tag is-cash">Cash</span> are cash
              positions. If something here is wrong, please contact the HR team.
            </p>
            <PositionHistory
              positions={data.standing.history}
              highlight={data.standing.exit ? data.standing.exit.new_position_from : undefined}
            />
          </CCardBody>
        </CCard>
      ) : null}

      <CCard>
        <CCardBody>
          <h2 className="h6 mb-3">My requests</h2>
          {loading ? (
            <div className="text-center py-4">
              <CSpinner color="primary" />
            </div>
          ) : rows.length === 0 ? (
            <div className="zb-mc-empty">
              No requests yet. Once you are due, use <strong>Request cash indemnity</strong> with
              your release letter and your promotion / assignment letter.
            </div>
          ) : (
            <div className="table-responsive">
              <CTable hover align="middle" className="zb-mc-table mb-0">
                <CTableHead>
                  <CTableRow>
                    <CTableHeaderCell>Request</CTableHeaderCell>
                    <CTableHeaderCell>Move</CTableHeaderCell>
                    <CTableHeaderCell>Share</CTableHeaderCell>
                    <CTableHeaderCell>Amount</CTableHeaderCell>
                    <CTableHeaderCell>Status</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {rows.map((r) => (
                    <CTableRow key={r._id} onClick={() => openRequest(r._id)}>
                      <CTableDataCell>
                        <span className="zb-mc-ref">{r.reference_number}</span>
                        <span className="zb-mc-sub">Filed {fmtWhen(r.filed_at)}</span>
                      </CTableDataCell>
                      <CTableDataCell>
                        {lastCash(r)} → {r.new_position}
                      </CTableDataCell>
                      <CTableDataCell>{r.request_percent}%</CTableDataCell>
                      <CTableDataCell>
                        {r.status === 'completed' ? `ETB ${fmtMoney(r.payable_amount)}` : '—'}
                      </CTableDataCell>
                      <CTableDataCell>
                        <StatusBadge status={r.status} />
                      </CTableDataCell>
                    </CTableRow>
                  ))}
                </CTableBody>
              </CTable>
            </div>
          )}
        </CCardBody>
      </CCard>

      <CModal
        visible={!!formFor}
        onClose={() => setFormFor(null)}
        size="lg"
        backdrop="static"
        alignment="center"
        scrollable
      >
        <CModalHeader>
          <CModalTitle>
            {formFor && formFor.request
              ? `Fix ${formFor.request.reference_number}`
              : 'Request cash indemnity'}
          </CModalTitle>
        </CModalHeader>
        <CModalBody>
          {formFor ? (
            <CashIndemnityForm
              accessToken={accessToken}
              me={data}
              request={formFor.request}
              onDone={onSaved}
              onCancel={() => setFormFor(null)}
            />
          ) : null}
        </CModalBody>
      </CModal>

      <CModal
        visible={!!open && !formFor}
        onClose={() => setOpen(null)}
        size="lg"
        alignment="center"
        scrollable
      >
        <CModalHeader>
          <CModalTitle>Cash indemnity</CModalTitle>
        </CModalHeader>
        <CModalBody>
          {open ? <CashIndemnityDetail request={open} accessToken={accessToken} /> : null}
        </CModalBody>
        {canAmend || canWithdraw ? (
          <CModalFooter>
            {canWithdraw ? (
              <CButton
                color="secondary"
                variant="outline"
                disabled={withdrawing}
                onClick={doWithdraw}
              >
                Withdraw
              </CButton>
            ) : null}
            {canAmend ? (
              <CButton color="danger" onClick={() => setFormFor({ request: open })}>
                Fix &amp; send again
              </CButton>
            ) : null}
          </CModalFooter>
        ) : null}
      </CModal>
    </div>
  )
}

EmployeeCard.propTypes = { state: PropTypes.object.isRequired, onRetry: PropTypes.func.isRequired }
Standing.propTypes = { data: PropTypes.object.isRequired }

export default CashIndemnityUserPage
