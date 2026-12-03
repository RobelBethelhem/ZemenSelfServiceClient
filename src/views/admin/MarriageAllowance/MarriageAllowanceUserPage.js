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
import { fetchMa, fetchMaMe, fetchMyMa, withdrawMa } from '../../../api/marriageAllowance'
import MarriageAllowanceDetail, { StatusBadge } from './MarriageAllowanceDetail'
import MarriageAllowanceForm from './MarriageAllowanceForm'
import { refreshMaContext } from './maContext'
import { daysWord, fmtDay, fmtWhen, spouseName } from './maMeta'
import '../MedicalClaim/medicalClaim.css'
import './marriageAllowance.css'

// The employee's side of the marriage allowance: their HRIS details, whether
// the waiting period after hire is over, the request form, and their requests.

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
          <dt>Position</dt>
          <dd>{e.position || '—'}</dd>
        </div>
        <div>
          <dt>Job grade</dt>
          <dd>{e.job_grade || '—'}</dd>
        </div>
        <div>
          <dt>Date of hire</dt>
          <dd>{fmtDay(e.employment_date) || '—'}</dd>
        </div>
      </dl>
    </section>
  )
}

const Eligibility = ({ data }) => {
  const el = data.eligibility
  if (data.employee.terminated) {
    return <CAlert color="danger">HRIS shows you have left the bank.</CAlert>
  }
  if (!el.known) {
    return (
      <CAlert color="danger">
        HRIS has no date of hire for you, so eligibility cannot be checked. Please contact the HR
        team.
      </CAlert>
    )
  }
  if (el.eligible) {
    return (
      <div className="zb-ma-elig is-ok mb-3">
        <div className="zb-ma-elig-count">
          <strong>{el.days_served}</strong>
          <small>days served</small>
        </div>
        <div>
          <strong>You can request the marriage allowance.</strong>
          <div className="small text-medium-emphasis">
            The waiting period for you is {daysWord(el.required_days)} after your date of hire —{' '}
            {el.rule.label}.
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="zb-ma-elig mb-3">
      <div className="zb-ma-elig-count">
        <strong>{el.days_left}</strong>
        <small>days left</small>
      </div>
      <div>
        <strong>
          You can request it from {fmtDay(el.eligible_on)}, {daysWord(el.required_days)} after your
          date of hire.
        </strong>
        <div className="small text-medium-emphasis">
          {el.rule.label}. You can fill in the request now: the portal will keep it and send it to
          HR by itself on {fmtDay(el.eligible_on)}.
        </div>
      </div>
    </div>
  )
}

const MarriageAllowanceUserPage = () => {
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
      setMe({ data: await fetchMaMe({ accessToken }) })
    } catch (e) {
      setMe({ error: e.message || 'Your details could not be read from HRIS.', status: e.status })
    }
  }, [accessToken])

  const loadRows = useCallback(async () => {
    setLoading(true)
    try {
      setRows(await fetchMyMa({ accessToken }))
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
      setOpen(await fetchMa({ accessToken, id }))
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
    refreshMaContext(accessToken)
  }

  const doWithdraw = async () => {
    if (!open) return
    setWithdrawing(true)
    try {
      const result = await withdrawMa({ accessToken, id: open._id })
      setOpen(null)
      setNotice(
        open.status === 'scheduled' ? 'The scheduled request was cancelled.' : result.message,
      )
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
  const canRequest = data && !active && !data.employee.terminated && data.eligibility.known
  const windowMonths = data ? data.rules.window_months : 6
  const canAmend = open && open.status === 'returned'
  const canWithdraw = open && ['scheduled', 'pending_check', 'returned'].includes(open.status)

  return (
    <div className="zb-mc zb-ma">
      <section className="zb-mc-hero">
        <div>
          <h1>Marriage Allowance</h1>
          <p>
            Married recently? Request the bank&apos;s marriage allowance within {windowMonths}{' '}
            months of your marriage. HR checks it, it is approved, and Finance pays it.
          </p>
        </div>
        <CButton color="light" size="lg" disabled={!canRequest} onClick={() => setFormFor({})}>
          + Request allowance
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
      {data ? <Eligibility data={data} /> : null}

      {active ? (
        <CAlert
          color="info"
          className="d-flex flex-wrap align-items-center justify-content-between gap-2"
        >
          <span>
            {active.status === 'scheduled' ? (
              <>
                Your request is scheduled: the portal sends it to HR on{' '}
                <strong>{fmtDay(active.scheduled_for)}</strong>.
              </>
            ) : active.status === 'returned' ? (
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

      <CCard>
        <CCardBody>
          <h2 className="h6 mb-3">My requests</h2>
          {loading ? (
            <div className="text-center py-4">
              <CSpinner color="primary" />
            </div>
          ) : rows.length === 0 ? (
            <div className="zb-mc-empty">
              No requests yet. Use <strong>Request allowance</strong> once you have your marriage
              certificate.
            </div>
          ) : (
            <div className="table-responsive">
              <CTable hover align="middle" className="zb-mc-table mb-0">
                <CTableHead>
                  <CTableRow>
                    <CTableHeaderCell>Request</CTableHeaderCell>
                    <CTableHeaderCell>Spouse</CTableHeaderCell>
                    <CTableHeaderCell>Date of marriage</CTableHeaderCell>
                    <CTableHeaderCell>Status</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {rows.map((r) => (
                    <CTableRow key={r._id} onClick={() => openRequest(r._id)}>
                      <CTableDataCell>
                        <span className="zb-mc-ref">
                          {r.reference_number ||
                            (r.status === 'scheduled' ? `Sends ${fmtDay(r.scheduled_for)}` : '—')}
                        </span>
                        <span className="zb-mc-sub">Filed {fmtWhen(r.filed_at)}</span>
                      </CTableDataCell>
                      <CTableDataCell>{spouseName(r)}</CTableDataCell>
                      <CTableDataCell>{fmtDay(r.marriage_date)}</CTableDataCell>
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
              : 'Request the marriage allowance'}
          </CModalTitle>
        </CModalHeader>
        <CModalBody>
          {formFor ? (
            <MarriageAllowanceForm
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
          <CModalTitle>Marriage allowance</CModalTitle>
        </CModalHeader>
        <CModalBody>
          {open ? <MarriageAllowanceDetail request={open} accessToken={accessToken} /> : null}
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
                {open.status === 'scheduled' ? 'Cancel the schedule' : 'Withdraw'}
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
Eligibility.propTypes = { data: PropTypes.object.isRequired }

export default MarriageAllowanceUserPage
