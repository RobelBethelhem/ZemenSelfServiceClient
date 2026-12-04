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
  CFormSelect,
  CListGroup,
  CListGroupItem,
  CRow,
  CSpinner,
} from '@coreui/react'
import {
  fetchMaGrades,
  fetchMaSettings,
  saveMaSettings,
  searchMaUsers,
} from '../../../api/marriageAllowance'
import { refreshMaContext } from './maContext'
import { fmtWhen } from './maMeta'
import '../MedicalClaim/medicalClaim.css'
import './marriageAllowance.css'

// Marriage allowance rules and people: the waiting period after the date of
// hire (by job grade and by position), how long after the marriage a request
// is accepted, who approves (up to two) and who in Finance handles it.

const OPS = [
  { key: 'at_or_above', label: 'at or above' },
  { key: 'at_or_below', label: 'at or below' },
  { key: 'exactly', label: 'exactly' },
]

const UserSearch = ({ accessToken, placeholder, disabled, onPick }) => {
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
        setResults(await searchMaUsers({ accessToken, q: q.trim() }))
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
        disabled={disabled}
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

const Chip = ({ text, sub, onRemove }) => (
  <span className="zb-mc-file me-2 mb-2">
    <span>
      <strong>{text}</strong>
      {sub ? ` · ${sub}` : ''}
    </span>
    <button type="button" aria-label={`Remove ${text}`} onClick={onRemove}>
      ×
    </button>
  </span>
)

const addPerson = (list, p) => (list.some((x) => x.user === p.user) ? list : [...list, p])

const MarriageAllowanceSettings = () => {
  const accessToken = useSelector((s) => s.user.accessToken)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [grades, setGrades] = useState({ list: [], source: '' })

  const [windowMonths, setWindowMonths] = useState('6')
  const [defaultDays, setDefaultDays] = useState('90')
  const [positionDays, setPositionDays] = useState('60')
  const [keywords, setKeywords] = useState([])
  const [keywordText, setKeywordText] = useState('')
  const [rules, setRules] = useState([])
  const [approvers, setApprovers] = useState([])
  const [finance, setFinance] = useState([])
  const [meta, setMeta] = useState({})

  useEffect(() => {
    Promise.all([fetchMaSettings({ accessToken }), fetchMaGrades({ accessToken })])
      .then(([s, g]) => {
        setWindowMonths(String(s.window_months))
        setDefaultDays(String(s.default_days))
        setPositionDays(String(s.position_days))
        setKeywords(s.position_keywords || [])
        setRules((s.grade_rules || []).map((r) => ({ ...r, days: String(r.days) })))
        setApprovers(s.approvers || [])
        setFinance(s.finance_users || [])
        setMeta({ by: s.updated_by, at: s.updated_at })
        setGrades({ list: g.data || [], source: g.source })
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [accessToken])

  const setRule = (i, change) =>
    setRules((prev) => prev.map((r, j) => (j === i ? { ...r, ...change } : r)))

  const addKeyword = () => {
    const k = keywordText.trim().replace(/\s+/g, ' ')
    if (k && !keywords.some((x) => x.toLowerCase() === k.toLowerCase()))
      setKeywords([...keywords, k])
    setKeywordText('')
  }

  const save = async () => {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const result = await saveMaSettings({
        accessToken,
        settings: {
          window_months: Number(windowMonths),
          default_days: Number(defaultDays),
          position_days: Number(positionDays),
          position_keywords: keywords,
          grade_rules: rules.map((r) => ({ grade: r.grade, op: r.op, days: Number(r.days) })),
          approvers: approvers.map((a) => a.user),
          finance_users: finance.map((f) => f.user),
        },
      })
      setNotice(result.message || 'Settings saved.')
      setMeta({ by: 'you', at: new Date().toISOString() })
      refreshMaContext(accessToken)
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

  // A grade a saved rule uses but HRIS no longer lists stays selectable.
  const gradeOptions = [...new Set([...grades.list, ...rules.map((r) => r.grade).filter(Boolean)])]

  return (
    <CCard className="zb-mc zb-ma">
      <CCardHeader>
        <strong>Marriage Allowance settings</strong>
        <div className="small text-medium-emphasis">
          HR (any admin) checks each request, one of the approvers below approves it, then the
          finance staff receive the letter and approve it for payment.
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

        <h2 className="h6">Waiting period after the date of hire</h2>
        <p className="small text-medium-emphasis mb-3">
          How long after joining the bank an employee can request the allowance. Every rule that
          matches an employee counts and the <strong>shortest</strong> waiting period applies; with
          no match, the standard period applies. Changes apply to requests filed from now on.
        </p>

        <CRow className="g-3 mb-3">
          <CCol sm={6} md={4}>
            <CFormLabel className="small mb-1">Standard waiting period (days)</CFormLabel>
            <CFormInput
              type="number"
              min={0}
              max={3650}
              value={defaultDays}
              onChange={(e) => setDefaultDays(e.target.value)}
            />
          </CCol>
        </CRow>

        <div className="small fw-semibold mb-2">By job grade (from HRIS)</div>
        {rules.length === 0 ? (
          <div className="small text-medium-emphasis mb-2">No job grade rules.</div>
        ) : null}
        {rules.map((r, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <div className="zb-ma-rule" key={i}>
            <CFormSelect
              aria-label="Job grade"
              value={r.grade}
              onChange={(e) => setRule(i, { grade: e.target.value })}
            >
              <option value="">Grade…</option>
              {gradeOptions.map((g) => (
                <option key={g} value={g}>
                  Grade {g}
                </option>
              ))}
            </CFormSelect>
            <CFormSelect
              aria-label="Which grades"
              value={r.op}
              onChange={(e) => setRule(i, { op: e.target.value })}
            >
              {OPS.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </CFormSelect>
            <div className="input-group">
              <CFormInput
                type="number"
                min={0}
                max={3650}
                aria-label="Days"
                value={r.days}
                onChange={(e) => setRule(i, { days: e.target.value })}
              />
              <span className="input-group-text">days</span>
            </div>
            <CButton
              color="secondary"
              variant="ghost"
              aria-label="Remove rule"
              onClick={() => setRules((prev) => prev.filter((_, j) => j !== i))}
            >
              ×
            </CButton>
          </div>
        ))}
        <CButton
          size="sm"
          color="secondary"
          variant="outline"
          className="mb-1"
          disabled={rules.length >= 20}
          onClick={() =>
            setRules((prev) => [...prev, { grade: '', op: 'at_or_above', days: '60' }])
          }
        >
          + Add grade rule
        </CButton>
        {grades.source && grades.source !== 'HRIS' ? (
          <div className="small text-warning">
            HRIS could not be reached; showing the usual grades.
          </div>
        ) : null}

        <div className="small fw-semibold mt-4 mb-2">By position</div>
        <p className="small text-medium-emphasis mb-2">
          An employee whose HRIS position contains one of these words (for example
          &quot;Manager&quot;, &quot;Section Head&quot;) waits the number of days set here.
        </p>
        <div className="mb-2 d-flex flex-wrap">
          {keywords.length ? (
            keywords.map((k) => (
              <Chip
                key={k}
                text={k}
                onRemove={() => setKeywords(keywords.filter((x) => x !== k))}
              />
            ))
          ) : (
            <span className="small text-medium-emphasis">No position words.</span>
          )}
        </div>
        <CRow className="g-2 mb-4">
          <CCol sm={6} md={4}>
            <div className="input-group">
              <CFormInput
                value={keywordText}
                maxLength={60}
                placeholder="Add a word, e.g. Director"
                onChange={(e) => setKeywordText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addKeyword()
                  }
                }}
              />
              <CButton color="secondary" variant="outline" onClick={addKeyword}>
                Add
              </CButton>
            </div>
          </CCol>
          <CCol sm={6} md={4}>
            <div className="input-group">
              <span className="input-group-text">Wait</span>
              <CFormInput
                type="number"
                min={0}
                max={3650}
                aria-label="Waiting period for these positions"
                value={positionDays}
                onChange={(e) => setPositionDays(e.target.value)}
              />
              <span className="input-group-text">days</span>
            </div>
          </CCol>
        </CRow>

        <h2 className="h6">Date of marriage</h2>
        <p className="small text-medium-emphasis mb-2">
          A request is accepted only within this many months of the marriage, counted from the day
          the employee files it.
        </p>
        <CRow className="g-3 mb-4">
          <CCol sm={6} md={4}>
            <div className="input-group">
              <CFormInput
                type="number"
                min={1}
                max={60}
                aria-label="Months after the marriage"
                value={windowMonths}
                onChange={(e) => setWindowMonths(e.target.value)}
              />
              <span className="input-group-text">months</span>
            </div>
          </CCol>
        </CRow>

        <h2 className="h6">Approvers (&quot;Approved by&quot;)</h2>
        <p className="small text-medium-emphasis mb-1">
          Up to two people. Either one approves a request after HR has checked it; whoever checked a
          request cannot also approve it.
        </p>
        <p className="small zb-ma-shared mb-2">
          Shared by Marriage Allowance and Cash Indemnity. Changing them here changes them there
          too.
        </p>
        <div className="mb-2 d-flex flex-wrap">
          {approvers.length ? (
            approvers.map((a) => (
              <Chip
                key={a.user}
                text={a.name || a.user}
                sub={a.user}
                onRemove={() => setApprovers((prev) => prev.filter((x) => x.user !== a.user))}
              />
            ))
          ) : (
            <span className="small text-danger">
              No approvers yet — HR cannot pass requests on.
            </span>
          )}
        </div>
        <CRow className="mb-4">
          <CCol md={6}>
            <UserSearch
              accessToken={accessToken}
              disabled={approvers.length >= 2}
              placeholder={
                approvers.length >= 2 ? 'Two approvers chosen' : 'Search by name or username…'
              }
              onPick={(u) => setApprovers((prev) => addPerson(prev, u).slice(0, 2))}
            />
          </CCol>
        </CRow>

        <h2 className="h6">Finance staff</h2>
        <p className="small text-medium-emphasis mb-1">
          They see approved requests with the letter and the certificate, can print both, and
          approve the payment. Any one of them may act.
        </p>
        <p className="small zb-ma-shared mb-2">
          Shared by Medical Reimbursement, Marriage Allowance and Cash Indemnity. Changing them here
          changes them there too.
        </p>
        <div className="mb-2 d-flex flex-wrap">
          {finance.length ? (
            finance.map((f) => (
              <Chip
                key={f.user}
                text={f.name || f.user}
                sub={f.user}
                onRemove={() => setFinance((prev) => prev.filter((x) => x.user !== f.user))}
              />
            ))
          ) : (
            <span className="small text-danger">
              No finance staff yet — requests cannot be approved.
            </span>
          )}
        </div>
        <CRow className="mb-4">
          <CCol md={6}>
            <UserSearch
              accessToken={accessToken}
              placeholder="Add a finance staff member…"
              onPick={(u) => setFinance((prev) => addPerson(prev, u))}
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
  disabled: PropTypes.bool,
  onPick: PropTypes.func.isRequired,
}
Chip.propTypes = {
  text: PropTypes.string.isRequired,
  sub: PropTypes.string,
  onRemove: PropTypes.func.isRequired,
}

export default MarriageAllowanceSettings
