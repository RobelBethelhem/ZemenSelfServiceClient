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
import { decideCi, fetchCi, fetchCiQueue, financeApproveCi } from '../../../api/cashIndemnity'
import CashIndemnityDetail, { StatusBadge } from './CashIndemnityDetail'
import { refreshCiContext, useCiContext } from './ciContext'
import { fmtDay, fmtMoney, fmtWhen, lastCash, payableOf } from './ciMeta'
import '../MedicalClaim/medicalClaim.css'
import '../MarriageAllowance/marriageAllowance.css'
import './cashIndemnity.css'

// Inbox for the people who move a cash indemnity request along: HR checks it
// (any admin), one of the approvers approves it, and Finance enters the
// accumulated amount (core banking does not give it) and approves the
// payment. Each sees only their own tabs.

const VIEWS = [
  { key: 'check', flag: 'hr', label: 'HR check' },
  { key: 'approval', flag: 'approver', label: 'Approval' },
  { key: 'finance', flag: 'finance', label: 'Finance' },
]

const AMOUNT_RX = /^\d+(\.\d{1,2})?$/

const FinancePanel = ({ request: r, accessToken, onDone }) => {
  const [amount, setAmount] = useState(r.last_accumulated != null ? String(r.last_accumulated) : '')
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const clean = amount.replace(/,/g, '').trim()
  const valid = AMOUNT_RX.test(clean) && Number(clean) > 0
  const payable = valid ? payableOf(clean, r.release_percent, r.paid_amount_before) : null

  const approve = async () => {
    if (!valid) {
      setError('Enter the accumulated cash indemnity amount (more than 0, at most two decimals).')
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await financeApproveCi({
        accessToken,
        id: r._id,
        accumulated_amount: clean,
        payment_reference: reference.trim(),
        note: note.trim(),
      })
      onDone(result.message)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="w-100">
      <CRow className="g-2">
        <CCol md={5}>
          <CFormLabel htmlFor="ci-accumulated" className="small mb-1">
            Accumulated cash indemnity (ETB)
          </CFormLabel>
          <CFormInput
            id="ci-accumulated"
            inputMode="decimal"
            value={amount}
            maxLength={20}
            placeholder="e.g. 120000.00"
            invalid={!!amount && !valid}
            onChange={(e) => setAmount(e.target.value)}
          />
          {r.last_accumulated != null ? (
            <div className="small text-medium-emphasis mt-1">
              Filled in from the earlier request ({fmtMoney(r.last_accumulated)}). Change it if it
              has grown.
            </div>
          ) : null}
        </CCol>
        <CCol md={7}>
          <div className="zb-ci-payable" aria-live="polite">
            <div className="small text-medium-emphasis">
              {r.release_percent}% of the accumulated amount
              {r.paid_amount_before
                ? `, less ETB ${fmtMoney(r.paid_amount_before)} paid before`
                : ''}
            </div>
            <div className="zb-ci-payable-amount">
              {payable == null ? 'ETB —' : `ETB ${fmtMoney(payable)}`}
            </div>
            <div className="small text-medium-emphasis">to pay</div>
          </div>
        </CCol>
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
      {payable === 0 ? (
        <CAlert color="warning" className="mt-2 mb-0 py-2 small">
          Nothing is left to pay: what was paid before already covers this share.
        </CAlert>
      ) : null}
      {error ? (
        <CAlert color="danger" className="mt-2 mb-0 py-2">
          {error}
        </CAlert>
      ) : null}
      <div className="d-flex justify-content-end mt-2">
        <CButton color="success" disabled={busy || !valid} onClick={approve}>
          {busy ? <CSpinner size="sm" className="me-2" /> : null}
          {payable == null ? 'Approve' : `Approve — pay ETB ${fmtMoney(payable)}`}
        </CButton>
      </div>
    </div>
  )
}

const ActionPanel = ({ request: r, accessToken, onDone }) => {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const can = r.can || {}

  if (can.finance) return <FinancePanel request={r} accessToken={accessToken} onDone={onDone} />

  const stage = can.check ? 'check' : 'approval'
  const act = async (decision) => {
    setBusy(true)
    setError('')
    try {
      const result = await decideCi({ accessToken, id: r._id, stage, decision, note: note.trim() })
      onDone(result.message)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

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
      {error ? (
        <CAlert color="danger" className="mt-2 mb-0 py-2">
          {error}
        </CAlert>
      ) : null}
      <div className="d-flex justify-content-end gap-2 mt-2">
        <CButton
          color="danger"
          variant="outline"
          disabled={busy || note.trim().length < 3}
          onClick={() => act('return')}
        >
          Return to employee
        </CButton>
        {stage === 'check' || can.approve ? (
          <CButton color="success" disabled={busy} onClick={() => act('approve')}>
            {busy ? <CSpinner size="sm" className="me-2" /> : null}
            {stage === 'check' ? 'Checked — send for approval' : 'Approve — send to Finance'}
          </CButton>
        ) : null}
      </div>
    </div>
  )
}

const CashIndemnityInbox = () => {
  const accessToken = useSelector((s) => s.user.accessToken)
  const ctx = useCiContext()

  const views = VIEWS.filter((v) => ctx.flags[v.flag])
  const [view, setView] = useState(null)
  const [scope, setScope] = useState('pending')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [open, setOpen] = useState(null)

  const active =
    view && views.some((v) => v.key === view) ? view : views.length ? views[0].key : null

  const load = useCallback(async () => {
    if (!active) return
    setLoading(true)
    setError('')
    try {
      setRows(await fetchCiQueue({ accessToken, view: active, scope }))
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
      setOpen(await fetchCi({ accessToken, id }))
    } catch (e) {
      setError(e.message)
    }
  }

  const onActed = (message) => {
    setOpen(null)
    setNotice(message || 'Done.')
    load()
    refreshCiContext(accessToken)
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
          No cash indemnity requests are assigned to you. HR, the approvers and the finance staff
          named in the payment request settings see their requests here.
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
    <div className="zb-mc zb-ma zb-ci">
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-3">
        <div>
          <h1 className="h4 mb-1">Cash indemnity inbox</h1>
          <div className="text-medium-emphasis small">
            HR checks it, an approver approves it, then Finance enters the accumulated amount and
            approves the payment.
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
          Payment Request → Cash Settings.
        </CAlert>
      ) : null}
      {!ctx.finance_configured && active === 'approval' ? (
        <CAlert color="warning">
          No finance staff are set yet, so requests cannot be approved. An admin can set them under
          Payment Request → Cash Settings.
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
                    <CTableHeaderCell>Move out of cash</CTableHeaderCell>
                    <CTableHeaderCell>Share</CTableHeaderCell>
                    <CTableHeaderCell>Status</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {rows.map((r) => (
                    <CTableRow key={r._id} onClick={() => openRequest(r._id)}>
                      <CTableDataCell>
                        <span className="zb-mc-ref">{r.reference_number}</span>
                        <span className="zb-mc-sub">{fmtWhen(r.submitted_at || r.filed_at)}</span>
                      </CTableDataCell>
                      <CTableDataCell>
                        {r.employee_name}
                        <span className="zb-mc-sub">{r.employee_id}</span>
                      </CTableDataCell>
                      <CTableDataCell>
                        {lastCash(r)} → {r.new_position}
                        <span className="zb-mc-sub">From {fmtDay(r.new_position_from)}</span>
                      </CTableDataCell>
                      <CTableDataCell>
                        {r.request_percent}%
                        {r.status === 'completed' ? (
                          <span className="zb-mc-sub">ETB {fmtMoney(r.payable_amount)}</span>
                        ) : null}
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
        visible={!!open}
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
        {open && (canAct || can.own) && !['completed', 'withdrawn'].includes(open.status) ? (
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

FinancePanel.propTypes = {
  request: PropTypes.object.isRequired,
  accessToken: PropTypes.string,
  onDone: PropTypes.func.isRequired,
}
ActionPanel.propTypes = {
  request: PropTypes.object.isRequired,
  accessToken: PropTypes.string,
  onDone: PropTypes.func.isRequired,
}

export default CashIndemnityInbox
