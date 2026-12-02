import React, { useCallback, useEffect, useMemo, useState } from 'react'
import PropTypes from 'prop-types'
import { useSelector } from 'react-redux'
import { jwtDecode } from 'jwt-decode'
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
import { decideClaim, fetchClaim, fetchClaimQueue, payClaim } from '../../../api/medicalClaim'
import ClaimDetail, { StatusBadge } from './ClaimDetail'
import { refreshClaimContext, useClaimContext } from './claimContext'
import { beneficiaryLabel, fmtDay, fmtMoney, fmtWhen } from './claimMeta'
import './medicalClaim.css'

// Inbox for the people who move claims along: HR (any admin), the assigned
// director, and the assigned finance staff. Each sees only their own tabs.

const VIEWS = [
  { key: 'hr', flag: 'hr', label: 'HR review', waiting: 'pending_hr' },
  { key: 'director', flag: 'director', label: 'Director approval', waiting: 'pending_director' },
  { key: 'finance', flag: 'finance', label: 'Finance payment', waiting: 'pending_finance' },
]

const myUserId = (token) => {
  try {
    return String(jwtDecode(token)._id || '')
  } catch (e) {
    return ''
  }
}

const ActionPanel = ({ view, claim, accessToken, onDone }) => {
  const [note, setNote] = useState('')
  const [reference, setReference] = useState('')
  const [paid, setPaid] = useState(String(claim.amount_reimbursable))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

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

  if (view === 'finance') {
    return (
      <div className="w-100">
        <CRow className="g-2">
          <CCol md={5}>
            <CFormLabel className="small mb-1">Payment / voucher reference</CFormLabel>
            <CFormInput
              value={reference}
              maxLength={100}
              onChange={(e) => setReference(e.target.value)}
            />
          </CCol>
          <CCol md={3}>
            <CFormLabel className="small mb-1">Amount paid (ETB)</CFormLabel>
            <CFormInput
              inputMode="decimal"
              value={paid}
              onChange={(e) => setPaid(e.target.value.replace(/[^\d.,]/g, ''))}
            />
          </CCol>
          <CCol md={4}>
            <CFormLabel className="small mb-1">Note (optional)</CFormLabel>
            <CFormInput value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          </CCol>
        </CRow>
        {error ? (
          <CAlert color="danger" className="mt-2 mb-0 py-2">
            {error}
          </CAlert>
        ) : null}
        <div className="d-flex justify-content-end mt-2">
          <CButton
            color="success"
            disabled={busy || !reference.trim()}
            onClick={() =>
              act(() =>
                payClaim({
                  accessToken,
                  id: claim._id,
                  payment_reference: reference.trim(),
                  paid_amount: Number(String(paid).replace(/,/g, '')),
                  note: note.trim(),
                }),
              )
            }
          >
            {busy ? <CSpinner size="sm" className="me-2" /> : null}
            Record payment
          </CButton>
        </div>
      </div>
    )
  }

  const stage = view === 'director' ? 'director' : 'hr'
  return (
    <div className="w-100">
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
          onClick={() =>
            act(() =>
              decideClaim({
                accessToken,
                id: claim._id,
                stage,
                decision: 'reject',
                note: note.trim(),
              }),
            )
          }
        >
          Return to employee
        </CButton>
        <CButton
          color="success"
          disabled={busy}
          onClick={() =>
            act(() =>
              decideClaim({
                accessToken,
                id: claim._id,
                stage,
                decision: 'approve',
                note: note.trim(),
              }),
            )
          }
        >
          {busy ? <CSpinner size="sm" className="me-2" /> : null}
          {stage === 'hr' ? 'Approve and send to the director' : 'Approve and send to Finance'}
        </CButton>
      </div>
    </div>
  )
}

const MedicalClaimInbox = () => {
  const accessToken = useSelector((s) => s.user.accessToken)
  const ctx = useClaimContext()
  const me = useMemo(() => myUserId(accessToken), [accessToken])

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
      setRows(await fetchClaimQueue({ accessToken, view: active, scope }))
    } catch (e) {
      setError(e.message || 'The claims could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [accessToken, active, scope])

  useEffect(() => {
    load()
  }, [load])

  const openClaim = async (id) => {
    try {
      setOpen(await fetchClaim({ accessToken, id }))
    } catch (e) {
      setError(e.message)
    }
  }

  const onActed = (message) => {
    setOpen(null)
    setNotice(message || 'Done.')
    load()
    refreshClaimContext(accessToken)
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
          No medical claims are assigned to you. HR, the department director and the finance staff
          named in Medical Reimbursement settings see their claims here.
        </CCardBody>
      </CCard>
    )
  }

  const current = VIEWS.find((v) => v.key === active)
  const canAct = open && open.status === current.waiting
  const ownClaim = open && me && String(open.user_id) === me

  return (
    <div className="zb-mc">
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-3">
        <div>
          <h1 className="h4 mb-1">Medical claims inbox</h1>
          <div className="text-medium-emphasis small">
            HR reviews first, then the director approves, then Finance pays.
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
                {ctx.pending[v.key] ? <CBadge color="danger">{ctx.pending[v.key]}</CBadge> : null}
              </CNavLink>
            </CNavItem>
          ))}
        </CNav>
      </div>

      {!ctx.director_configured && active === 'hr' ? (
        <CAlert color="warning">
          No director is set yet, so HR cannot approve claims. An admin can set one under Medical
          Reimbursement → Settings.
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
              {scope === 'pending' ? 'Nothing is waiting for you. 🎉' : 'No claims yet.'}
            </div>
          ) : (
            <div className="table-responsive" style={{ opacity: loading ? 0.6 : 1 }}>
              <CTable hover align="middle" className="zb-mc-table mb-0">
                <CTableHead>
                  <CTableRow>
                    <CTableHeaderCell>Claim</CTableHeaderCell>
                    <CTableHeaderCell>Employee</CTableHeaderCell>
                    <CTableHeaderCell>Patient</CTableHeaderCell>
                    <CTableHeaderCell>Treatment</CTableHeaderCell>
                    <CTableHeaderCell className="is-num">Paid</CTableHeaderCell>
                    <CTableHeaderCell className="is-num">Refund</CTableHeaderCell>
                    <CTableHeaderCell>Status</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {rows.map((c) => (
                    <CTableRow key={c._id} onClick={() => openClaim(c._id)}>
                      <CTableDataCell>
                        <span className="zb-mc-ref">{c.reference_number}</span>
                        <span className="zb-mc-sub">{fmtWhen(c.submitted_at)}</span>
                      </CTableDataCell>
                      <CTableDataCell>
                        {c.employee_name}
                        <span className="zb-mc-sub">{c.employee_id}</span>
                      </CTableDataCell>
                      <CTableDataCell>{beneficiaryLabel(c)}</CTableDataCell>
                      <CTableDataCell>
                        {c.facility_name}
                        <span className="zb-mc-sub">{fmtDay(c.service_date)}</span>
                      </CTableDataCell>
                      <CTableDataCell className="is-num">
                        {fmtMoney(c.amount_claimed)}
                      </CTableDataCell>
                      <CTableDataCell className="is-num">
                        {fmtMoney(c.status === 'paid' ? c.paid_amount : c.amount_reimbursable)}
                      </CTableDataCell>
                      <CTableDataCell>
                        <StatusBadge status={c.status} />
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
          <CModalTitle>Medical claim</CModalTitle>
        </CModalHeader>
        <CModalBody>
          {open ? <ClaimDetail claim={open} accessToken={accessToken} /> : null}
        </CModalBody>
        {open && canAct ? (
          <CModalFooter>
            {ownClaim ? (
              <div className="text-medium-emphasis small w-100">
                This is your own claim — someone else has to handle it.
              </div>
            ) : (
              <ActionPanel
                key={open._id}
                view={active}
                claim={open}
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
  view: PropTypes.string.isRequired,
  claim: PropTypes.object.isRequired,
  accessToken: PropTypes.string,
  onDone: PropTypes.func.isRequired,
}

export default MedicalClaimInbox
