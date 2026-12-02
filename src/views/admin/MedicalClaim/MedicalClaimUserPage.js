import React, { useCallback, useEffect, useState } from 'react'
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
import { fetchClaim, fetchMyClaims, withdrawClaim } from '../../../api/medicalClaim'
import ClaimDetail, { StatusBadge } from './ClaimDetail'
import ClaimForm from './ClaimForm'
import { refreshClaimContext, useClaimContext } from './claimContext'
import { beneficiaryLabel, fmtDay, fmtMoney, fmtWhen, statusOf } from './claimMeta'
import './medicalClaim.css'

// The employee's side of Medical Reimbursement: claim money back for treatment
// or medicine paid in cash outside the bank's medical providers, follow each
// claim, and amend one that HR or the director returned.

const MedicalClaimUserPage = () => {
  const accessToken = useSelector((s) => s.user.accessToken)
  const ctx = useClaimContext()

  const [claims, setClaims] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [formFor, setFormFor] = useState(null) // { claim? } while the form is open
  const [open, setOpen] = useState(null) // claim shown in detail
  const [withdrawing, setWithdrawing] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setClaims(await fetchMyClaims({ accessToken }))
    } catch (e) {
      setError(e.message || 'Your claims could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [accessToken])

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

  const onSaved = (claim, message) => {
    setFormFor(null)
    setOpen(null)
    setNotice(message || 'Your claim has been sent to HR.')
    load()
    refreshClaimContext(accessToken)
  }

  const doWithdraw = async () => {
    if (!open) return
    setWithdrawing(true)
    try {
      await withdrawClaim({ accessToken, id: open._id })
      setNotice(`${open.reference_number} withdrawn.`)
      setOpen(null)
      load()
    } catch (e) {
      setError(e.message)
    } finally {
      setWithdrawing(false)
    }
  }

  const canAmend = open && statusOf(open.status).returned
  const canWithdraw =
    open && ['pending_hr', 'rejected_hr', 'rejected_director'].includes(open.status)

  return (
    <div className="zb-mc">
      <section className="zb-mc-hero">
        <div>
          <h1>Medical Reimbursement</h1>
          <p>
            Treated, tested or bought medicine outside the bank&apos;s medical providers and paid in
            cash? Claim it back. HR reviews it, the Performance Management and Employee Service
            director approves it, and Finance pays you.
          </p>
          <div className="zb-mc-rates">
            <span className="zb-mc-rate">
              <strong>{ctx.coverage.self}%</strong> for you
            </span>
            <span className="zb-mc-rate">
              <strong>{ctx.coverage.family}%</strong> for your spouse and children
            </span>
          </div>
        </div>
        <CButton color="light" size="lg" onClick={() => setFormFor({})}>
          + New claim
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

      <CCard>
        <CCardBody>
          <h2 className="h6 mb-3">My claims</h2>
          {loading ? (
            <div className="text-center py-4">
              <CSpinner color="primary" />
            </div>
          ) : claims.length === 0 ? (
            <div className="zb-mc-empty">
              No claims yet. Use <strong>New claim</strong> once you have your receipts and medical
              certificate.
            </div>
          ) : (
            <div className="table-responsive">
              <CTable hover align="middle" className="zb-mc-table mb-0">
                <CTableHead>
                  <CTableRow>
                    <CTableHeaderCell>Claim</CTableHeaderCell>
                    <CTableHeaderCell>Patient</CTableHeaderCell>
                    <CTableHeaderCell>Treatment</CTableHeaderCell>
                    <CTableHeaderCell className="is-num">Paid</CTableHeaderCell>
                    <CTableHeaderCell className="is-num">Refund</CTableHeaderCell>
                    <CTableHeaderCell>Status</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {claims.map((c) => (
                    <CTableRow key={c._id} onClick={() => openClaim(c._id)}>
                      <CTableDataCell>
                        <span className="zb-mc-ref">{c.reference_number}</span>
                        <span className="zb-mc-sub">{fmtWhen(c.submitted_at)}</span>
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
        visible={!!formFor}
        onClose={() => setFormFor(null)}
        size="lg"
        backdrop="static"
        alignment="center"
        scrollable
      >
        <CModalHeader>
          <CModalTitle>
            {formFor && formFor.claim
              ? `Amend ${formFor.claim.reference_number}`
              : 'New medical claim'}
          </CModalTitle>
        </CModalHeader>
        <CModalBody>
          {formFor ? (
            <ClaimForm
              accessToken={accessToken}
              coverage={ctx.coverage}
              claim={formFor.claim}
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
          <CModalTitle>Medical claim</CModalTitle>
        </CModalHeader>
        <CModalBody>
          {open ? <ClaimDetail claim={open} accessToken={accessToken} /> : null}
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
              <CButton color="danger" onClick={() => setFormFor({ claim: open })}>
                Amend &amp; send again
              </CButton>
            ) : null}
          </CModalFooter>
        ) : null}
      </CModal>
    </div>
  )
}

export default MedicalClaimUserPage
