import React, { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { useSelector } from 'react-redux'
import {
  CAlert,
  CBadge,
  CButton,
  CCard,
  CCardBody,
  CCol,
  CFormInput,
  CFormLabel,
  CFormTextarea,
  CModal,
  CModalBody,
  CModalFooter,
  CModalHeader,
  CModalTitle,
  CNav,
  CNavItem,
  CNavLink,
  CRow,
  CSpinner,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
} from '@coreui/react'
import { decideMa, fetchMa, fetchMaQueue, financeApproveMa } from '../../../api/marriageAllowance'
import MarriageAllowanceDetail, { StatusBadge } from './MarriageAllowanceDetail'
import MarriageAllowanceLetter from './MarriageAllowanceLetter'
import { refreshMaContext, useMaContext } from './maContext'
import { fmtDay, fmtWhen, spouseName } from './maMeta'
import '../MedicalClaim/medicalClaim.css'
import './marriageAllowance.css'

// Inbox for the people who move a marriage allowance along: HR checks it (any
// admin), one of the approvers approves it, and Finance — with the letter and
// the certificate — approves it for payment. Each sees only their own tabs.

const VIEWS = [
  { key: 'check', flag: 'hr', label: 'HR check' },
  { key: 'approval', flag: 'approver', label: 'Approval' },
  { key: 'finance', flag: 'finance', label: 'Finance' },
]

const ActionPanel = ({ request: r, accessToken, onDone }) => {
  const [note, setNote] = useState('')
  const [reference, setReference] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const can = r.can || {}

  const act = async (fn) => {
    setBusy(true)
    setError('')
    try {
      const result = await fn()
      onDone(result.message)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const errorBox = error ? (
    <CAlert color="danger" className="mt-2 mb-0 py-2">
      {error}
    </CAlert>
  ) : null

  if (can.finance) {
    return (
      <div className="w-100">
        <CRow className="g-2">
          <CCol md={5}>
            <CFormLabel className="small mb-1">Payment / voucher reference (optional)</CFormLabel>
            <CFormInput
              value={reference}
              maxLength={100}
              onChange={(e) => setReference(e.target.value)}
            />
          </CCol>
          <CCol md={7}>
            <CFormLabel className="small mb-1">Note (optional)</CFormLabel>
            <CFormInput value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          </CCol>
        </CRow>
        {errorBox}
        <div className="d-flex justify-content-end mt-2">
          <CButton
            color="success"
            disabled={busy}
            onClick={() =>
              act(() =>
                financeApproveMa({
                  accessToken,
                  id: r._id,
                  payment_reference: reference.trim(),
                  note: note.trim(),
                }),
              )
            }
          >
            {busy ? <CSpinner size="sm" className="me-2" /> : null}
            Approve
          </CButton>
        </div>
      </div>
    )
  }

  const stage = can.check ? 'check' : 'approval'
  return (
    <div className="w-100">
      {stage === 'approval' && can.checked_by_me ? (
        <CAlert color="warning" className="py-2 small">
          You checked this request, so the other approver has to approve it. You can still return
          it.
        </CAlert>
      ) : null}
      <CFormLabel className="small mb-1">
        Note — required when returning, so the employee knows what to fix
      </CFormLabel>
      <CFormTextarea
        rows={2}
        maxLength={1000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {errorBox}
      <div className="d-flex justify-content-end gap-2 mt-2">
        <CButton
          color="danger"
          variant="outline"
          disabled={busy || note.trim().length < 3}
          onClick={() =>
            act(() =>
              decideMa({ accessToken, id: r._id, stage, decision: 'return', note: note.trim() }),
            )
          }
        >
          Return to employee
        </CButton>
        {stage === 'check' || can.approve ? (
          <CButton
            color="success"
            disabled={busy}
            onClick={() =>
              act(() =>
                decideMa({ accessToken, id: r._id, stage, decision: 'approve', note: note.trim() }),
              )
            }
          >
            {busy ? <CSpinner size="sm" className="me-2" /> : null}
            {stage === 'check' ? 'Checked — send for approval' : 'Approve — send to Finance'}
          </CButton>
        ) : null}
      </div>
    </div>
  )
}

const MarriageAllowanceInbox = () => {
  const accessToken = useSelector((s) => s.user.accessToken)
  const ctx = useMaContext()

  const views = VIEWS.filter((v) => ctx.flags[v.flag])
  const [view, setView] = useState(null)
  const [scope, setScope] = useState('pending')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [open, setOpen] = useState(null)
  const [tab, setTab] = useState('details') // details | letter

  const active =
    view && views.some((v) => v.key === view) ? view : views.length ? views[0].key : null

  const load = useCallback(async () => {
    if (!active) return
    setLoading(true)
    setError('')
    try {
      setRows(await fetchMaQueue({ accessToken, view: active, scope }))
    } catch (e) {
      setError(e.message || 'The requests could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [accessToken, active, scope])

  useEffect(() => {
    load()
  }, [load])

  const openRequest = async (id) => {
    try {
      const r = await fetchMa({ accessToken, id })
      setTab('details')
      setOpen(r)
    } catch (e) {
      setError(e.message)
    }
  }

  const onActed = (message) => {
    setOpen(null)
    setNotice(message || 'Done.')
    load()
    refreshMaContext(accessToken)
  }

  if (!ctx.ready) {
    return (
      <div className="text-center py-5">
        <CSpinner color="primary" />
      </div>
    )
  }

  if (!views.length) {
    return (
      <CCard>
        <CCardBody className="zb-mc-empty">
          No marriage allowance requests are assigned to you. HR, the approvers and the finance
          staff named in Marriage Allowance settings see their requests here.
        </CCardBody>
      </CCard>
    )
  }

  const current = VIEWS.find((v) => v.key === active)
  const can = (open && open.can) || {}
  const canAct = can.check || can.return_approval || can.finance
  const pendingFor = {
    check: ctx.pending.check,
    approval: ctx.pending.approval,
    finance: ctx.pending.finance,
  }

  return (
    <div className="zb-mc zb-ma">
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-3">
        <div>
          <h1 className="h4 mb-1">Marriage allowance inbox</h1>
          <div className="text-medium-emphasis small">
            HR checks it, an approver approves it, then Finance gets the letter and approves it for
            payment.
          </div>
        </div>
        <CNav variant="pills" className="gap-1">
          {views.map((v) => (
            <CNavItem key={v.key}>
              <CNavLink
                href="#"
                active={active === v.key}
                onClick={(e) => {
                  e.preventDefault()
                  setView(v.key)
                }}
              >
                {v.label}{' '}
                {pendingFor[v.key] ? <CBadge color="danger">{pendingFor[v.key]}</CBadge> : null}
              </CNavLink>
            </CNavItem>
          ))}
        </CNav>
      </div>

      {!ctx.approvers_configured && active === 'check' ? (
        <CAlert color="warning">
          No approvers are set yet, so HR cannot pass requests on. An admin can set them under
          Payment Request → Marriage Allowance Settings.
        </CAlert>
      ) : null}
      {!ctx.finance_configured && active === 'approval' ? (
        <CAlert color="warning">
          No finance staff are set yet, so requests cannot be approved. An admin can set them under
          Payment Request → Marriage Allowance Settings.
        </CAlert>
      ) : null}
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

      <CCard>
        <CCardBody>
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <h2 className="h6 mb-0">{current.label}</h2>
            <CNav variant="underline">
              {[
                { key: 'pending', label: 'Waiting for me' },
                { key: 'all', label: 'All' },
              ].map((s) => (
                <CNavItem key={s.key}>
                  <CNavLink
                    href="#"
                    active={scope === s.key}
                    onClick={(e) => {
                      e.preventDefault()
                      setScope(s.key)
                    }}
                  >
                    {s.label}
                  </CNavLink>
                </CNavItem>
              ))}
            </CNav>
          </div>

          {loading && !rows.length ? (
            <div className="text-center py-4">
              <CSpinner color="primary" />
            </div>
          ) : rows.length === 0 ? (
            <div className="zb-mc-empty">
              {scope === 'pending' ? 'Nothing is waiting for you. 🎉' : 'No requests yet.'}
            </div>
          ) : (
            <div className="table-responsive" style={{ opacity: loading ? 0.6 : 1 }}>
              <CTable hover align="middle" className="zb-mc-table mb-0">
                <CTableHead>
                  <CTableRow>
                    <CTableHeaderCell>Request</CTableHeaderCell>
                    <CTableHeaderCell>Employee</CTableHeaderCell>
                    <CTableHeaderCell>Position</CTableHeaderCell>
                    <CTableHeaderCell>Spouse</CTableHeaderCell>
                    <CTableHeaderCell>Married</CTableHeaderCell>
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
                        <span className="zb-mc-sub">{fmtWhen(r.submitted_at || r.filed_at)}</span>
                      </CTableDataCell>
                      <CTableDataCell>
                        {r.employee_name}
                        <span className="zb-mc-sub">{r.employee_id}</span>
                      </CTableDataCell>
                      <CTableDataCell>
                        {r.position}
                        {r.job_grade ? (
                          <span className="zb-mc-sub">Grade {r.job_grade}</span>
                        ) : null}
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
        visible={!!open}
        onClose={() => setOpen(null)}
        size={tab === 'letter' ? 'xl' : 'lg'}
        alignment="center"
        scrollable
      >
        <CModalHeader>
          <CModalTitle>Marriage allowance</CModalTitle>
        </CModalHeader>
        <CModalBody>
          {open && can.letter ? (
            <CNav variant="tabs" className="mb-3">
              {[
                { key: 'details', label: 'Request' },
                { key: 'letter', label: 'Letter to Finance' },
              ].map((t) => (
                <CNavItem key={t.key}>
                  <CNavLink
                    href="#"
                    active={tab === t.key}
                    onClick={(e) => {
                      e.preventDefault()
                      setTab(t.key)
                    }}
                  >
                    {t.label}
                  </CNavLink>
                </CNavItem>
              ))}
            </CNav>
          ) : null}
          {open && tab === 'letter' && can.letter ? (
            <MarriageAllowanceLetter request={open} accessToken={accessToken} />
          ) : null}
          {open && (tab === 'details' || !can.letter) ? (
            <MarriageAllowanceDetail request={open} accessToken={accessToken} />
          ) : null}
        </CModalBody>
        {open &&
        (canAct || can.own) &&
        !['completed', 'withdrawn', 'cancelled'].includes(open.status) ? (
          <CModalFooter>
            {can.own ? (
              <div className="text-medium-emphasis small w-100">
                This is your own request — someone else has to handle it.
              </div>
            ) : (
              <ActionPanel
                key={open._id}
                request={open}
                accessToken={accessToken}
                onDone={onActed}
              />
            )}
          </CModalFooter>
        ) : null}
      </CModal>
    </div>
  )
}

ActionPanel.propTypes = {
  request: PropTypes.object.isRequired,
  accessToken: PropTypes.string,
  onDone: PropTypes.func.isRequired,
}

export default MarriageAllowanceInbox
