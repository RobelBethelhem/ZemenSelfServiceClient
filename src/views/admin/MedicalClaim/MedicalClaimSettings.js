import React, { useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { useSelector } from 'react-redux'
import {
  CAlert,
  CButton,
  CCard,
  CCardBody,
  CCardHeader,
  CCol,
  CFormInput,
  CFormLabel,
  CListGroup,
  CListGroupItem,
  CRow,
  CSpinner,
} from '@coreui/react'
import { fetchClaimSettings, saveClaimSettings, searchClaimUsers } from '../../../api/medicalClaim'
import { refreshClaimContext } from './claimContext'
import { fmtWhen } from './claimMeta'
import './medicalClaim.css'

// Who handles medical reimbursement claims after HR: the director of
// Performance Management and Employee Service (approves or returns) and the
// finance staff who pay (any of them may). HR review itself is any admin.

const UserSearch = ({ accessToken, placeholder, onPick }) => {
  const [text, setText] = useState('')
  const [results, setResults] = useState([])
  const [busy, setBusy] = useState(false)
  const timer = useRef(null)

  const search = (q) => {
    clearTimeout(timer.current)
    if (q.trim().length < 2) {
      setResults([])
      return
    }
    timer.current = setTimeout(async () => {
      setBusy(true)
      try {
        setResults(await searchClaimUsers({ accessToken, q: q.trim() }))
      } catch (e) {
        setResults([])
      } finally {
        setBusy(false)
      }
    }, 250)
  }

  return (
    <div style={{ position: 'relative' }}>
      <CFormInput
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value)
          search(e.target.value)
        }}
      />
      {busy ? <CSpinner size="sm" style={{ position: 'absolute', right: 10, top: 10 }} /> : null}
      {results.length ? (
        <CListGroup
          style={{
            position: 'absolute',
            zIndex: 1050,
            width: '100%',
            maxHeight: 240,
            overflowY: 'auto',
            boxShadow: '0 4px 12px rgba(0,0,0,.15)',
          }}
        >
          {results.map((r) => (
            <CListGroupItem
              key={r.user}
              component="button"
              type="button"
              onClick={() => {
                onPick(r)
                setText('')
                setResults([])
              }}
            >
              <strong>{r.name || r.user}</strong>{' '}
              <span className="text-medium-emphasis">{r.user}</span>
            </CListGroupItem>
          ))}
        </CListGroup>
      ) : null}
    </div>
  )
}

const PersonChip = ({ person, onRemove }) => (
  <span className="zb-mc-file me-2 mb-2">
    <span>
      <strong>{person.name || person.user}</strong> · {person.user}
    </span>
    <button type="button" aria-label={`Remove ${person.user}`} onClick={onRemove}>
      ×
    </button>
  </span>
)

const MedicalClaimSettings = () => {
  const accessToken = useSelector((s) => s.user.accessToken)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [director, setDirector] = useState(null)
  const [finance, setFinance] = useState([])
  const [coverageSelf, setCoverageSelf] = useState('100')
  const [coverageFamily, setCoverageFamily] = useState('90')
  const [meta, setMeta] = useState({})

  useEffect(() => {
    fetchClaimSettings({ accessToken })
      .then((s) => {
        setDirector(s.director_user ? { user: s.director_user, name: s.director_name } : null)
        setFinance(s.finance_users || [])
        setCoverageSelf(String(s.coverage_self))
        setCoverageFamily(String(s.coverage_family))
        setMeta({ by: s.updated_by, at: s.updated_at })
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [accessToken])

  const save = async () => {
    setSaving(true)
    setError('')
    try {
      const result = await saveClaimSettings({
        accessToken,
        settings: {
          director_user: director ? director.user : '',
          finance_users: finance.map((f) => f.user),
          coverage_self: coverageSelf,
          coverage_family: coverageFamily,
        },
      })
      setNotice(result.message || 'Settings saved.')
      setMeta({ by: 'you', at: new Date().toISOString() })
      refreshClaimContext(accessToken)
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="text-center py-5">
        <CSpinner color="primary" />
      </div>
    )
  }

  return (
    <CCard className="zb-mc">
      <CCardHeader>
        <strong>Medical Reimbursement settings</strong>
        <div className="small text-medium-emphasis">
          HR review is done by any admin. After HR, claims go to the director below, then to any of
          the finance staff for payment.
        </div>
      </CCardHeader>
      <CCardBody>
        {error ? (
          <CAlert color="danger" dismissible onClose={() => setError('')}>
            {error}
          </CAlert>
        ) : null}
        {notice ? (
          <CAlert color="success" dismissible onClose={() => setNotice('')}>
            {notice}
          </CAlert>
        ) : null}

        <h2 className="h6">Director — Performance Management and Employee Service</h2>
        <p className="small text-medium-emphasis mb-2">
          Approves or returns claims after HR. If this person changes, claims waiting for the
          director move to the new one.
        </p>
        <div className="mb-2">
          {director ? (
            <PersonChip person={director} onRemove={() => setDirector(null)} />
          ) : (
            <span className="small text-danger">
              No director set — HR cannot approve claims yet.
            </span>
          )}
        </div>
        <CRow className="mb-4">
          <CCol md={6}>
            <UserSearch
              accessToken={accessToken}
              placeholder={director ? 'Replace with…' : 'Search by name or username…'}
              onPick={(u) => setDirector(u)}
            />
          </CCol>
        </CRow>

        <h2 className="h6">Finance staff</h2>
        <p className="small text-medium-emphasis mb-1">
          Any of them can record a payment. Finance cannot return a claim.
        </p>
        <p className="small zb-mc-shared mb-2">
          Shared by Medical Reimbursement, Marriage Allowance and Cash Indemnity. Changing them here
          changes them there too.
        </p>
        <div className="mb-2 d-flex flex-wrap">
          {finance.length ? (
            finance.map((f) => (
              <PersonChip
                key={f.user}
                person={f}
                onRemove={() => setFinance((prev) => prev.filter((x) => x.user !== f.user))}
              />
            ))
          ) : (
            <span className="small text-danger">
              No finance staff yet — approved claims cannot be paid.
            </span>
          )}
        </div>
        <CRow className="mb-4">
          <CCol md={6}>
            <UserSearch
              accessToken={accessToken}
              placeholder="Add a finance staff member…"
              onPick={(u) =>
                setFinance((prev) => (prev.some((x) => x.user === u.user) ? prev : [...prev, u]))
              }
            />
          </CCol>
        </CRow>

        <h2 className="h6">Coverage</h2>
        <p className="small text-medium-emphasis mb-2">
          Share of the amount paid that the bank refunds. Applies to claims submitted from now on.
        </p>
        <CRow className="g-3 mb-4">
          <CCol sm={4} md={3}>
            <CFormLabel className="small mb-1">Employee (%)</CFormLabel>
            <CFormInput
              type="number"
              min={0}
              max={100}
              value={coverageSelf}
              onChange={(e) => setCoverageSelf(e.target.value)}
            />
          </CCol>
          <CCol sm={4} md={3}>
            <CFormLabel className="small mb-1">Spouse and children (%)</CFormLabel>
            <CFormInput
              type="number"
              min={0}
              max={100}
              value={coverageFamily}
              onChange={(e) => setCoverageFamily(e.target.value)}
            />
          </CCol>
        </CRow>

        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
          <span className="small text-medium-emphasis">
            {meta.at ? `Last saved ${fmtWhen(meta.at)}${meta.by ? ` by ${meta.by}` : ''}` : ''}
          </span>
          <CButton color="danger" disabled={saving} onClick={save}>
            {saving ? <CSpinner size="sm" className="me-2" /> : null}
            Save settings
          </CButton>
        </div>
      </CCardBody>
    </CCard>
  )
}

UserSearch.propTypes = {
  accessToken: PropTypes.string,
  placeholder: PropTypes.string,
  onPick: PropTypes.func.isRequired,
}

PersonChip.propTypes = {
  person: PropTypes.shape({ user: PropTypes.string, name: PropTypes.string }).isRequired,
  onRemove: PropTypes.func.isRequired,
}

export default MedicalClaimSettings
