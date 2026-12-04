import React, { useEffect, useMemo, useRef, useState } from 'react'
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
  CFormSwitch,
  CListGroup,
  CListGroupItem,
  CRow,
  CSpinner,
} from '@coreui/react'
import {
  fetchCiPositions,
  fetchCiSettings,
  saveCiSettings,
  searchCiUsers,
} from '../../../api/cashIndemnity'
import { refreshCiContext } from './ciContext'
import { fmtWhen, positionKey, rulesSentence } from './ciMeta'
import '../MedicalClaim/medicalClaim.css'
import '../MarriageAllowance/marriageAllowance.css'
import './cashIndemnity.css'

// Cash indemnity rules and people: which HRIS positions are cash positions,
// how much of the accumulated amount is released after how many months in the
// new position, whether only a direct move out of cash counts, and the
// approvers and finance staff — the last two shared with the other payment
// requests.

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
        setResults(await searchCiUsers({ accessToken, q: q.trim() }))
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
        <CListGroup className="zb-ci-dropdown">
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

// Search HRIS positions (spelling variants already merged by the server) and
// tick the cash ones.
const PositionPicker = ({ positions, chosen, onToggle }) => {
  const [text, setText] = useState('')
  const [openList, setOpenList] = useState(false)
  const box = useRef(null)
  const chosenKeys = useMemo(() => new Set(chosen.map(positionKey)), [chosen])

  useEffect(() => {
    const close = (e) => {
      if (box.current && !box.current.contains(e.target)) setOpenList(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const q = text.trim().toLowerCase()
  const matches = (q ? positions.filter((p) => p.name.toLowerCase().includes(q)) : positions).slice(
    0,
    80,
  )

  return (
    // Escape closes the list wherever the focus is inside the picker.
    <div
      ref={box}
      style={{ position: 'relative' }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpenList(false)
      }}
    >
      <CFormInput
        value={text}
        placeholder={`Search ${positions.length} HRIS positions, e.g. CSO, Cashier, Teller…`}
        aria-label="Search HRIS positions"
        onFocus={() => setOpenList(true)}
        onChange={(e) => {
          setText(e.target.value)
          setOpenList(true)
        }}
      />
      {openList && matches.length ? (
        <CListGroup className="zb-ci-dropdown" role="listbox" aria-label="HRIS positions">
          {matches.map((p) => {
            const on = chosenKeys.has(positionKey(p.name))
            return (
              <CListGroupItem
                key={p.name}
                component="button"
                type="button"
                role="option"
                aria-selected={on}
                className={`zb-ci-option${on ? ' is-on' : ''}`}
                onClick={() => onToggle(p.name)}
              >
                <span className="zb-ci-check" aria-hidden="true">
                  {on ? '✓' : ''}
                </span>
                <span className="flex-grow-1">{p.name}</span>
                {p.suggested && !on ? <span className="zb-ci-tag">looks like cash</span> : null}
              </CListGroupItem>
            )
          })}
          {!q && positions.length > matches.length ? (
            <CListGroupItem className="small text-medium-emphasis">
              Type to search the other {positions.length - matches.length} positions.
            </CListGroupItem>
          ) : null}
        </CListGroup>
      ) : null}
      {openList && q && !matches.length ? (
        <CListGroup className="zb-ci-dropdown">
          <CListGroupItem className="small text-medium-emphasis">
            No HRIS position matches &quot;{text.trim()}&quot;.
          </CListGroupItem>
        </CListGroup>
      ) : null}
    </div>
  )
}

const addPerson = (list, p) => (list.some((x) => x.user === p.user) ? list : [...list, p])

const CashIndemnitySettings = () => {
  const accessToken = useSelector((s) => s.user.accessToken)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [positions, setPositions] = useState({ list: [], error: '', loaded: false })
  const [cash, setCash] = useState([])
  const [rules, setRules] = useState([])
  const [direct, setDirect] = useState(true)
  const [approvers, setApprovers] = useState([])
  const [finance, setFinance] = useState([])
  const [shared, setShared] = useState({})
  const [meta, setMeta] = useState({})

  useEffect(() => {
    fetchCiSettings({ accessToken })
      .then((s) => {
        setCash(s.cash_positions || [])
        setRules(
          (s.release_rules || []).map((r) => ({
            after_months: String(r.after_months),
            percent: String(r.percent),
          })),
        )
        setDirect(s.require_direct_move !== false)
        setApprovers(s.approvers || [])
        setFinance(s.finance_users || [])
        setShared(s.shared_note || {})
        setMeta({ by: s.updated_by, at: s.updated_at })
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
    fetchCiPositions({ accessToken })
      .then((list) => setPositions({ list, error: '', loaded: true }))
      .catch((e) => setPositions({ list: [], error: e.message, loaded: true }))
  }, [accessToken])

  const toggleCash = (name) =>
    setCash((prev) => {
      const key = positionKey(name)
      return prev.some((p) => positionKey(p) === key)
        ? prev.filter((p) => positionKey(p) !== key)
        : [...prev, name].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
    })

  const chosenKeys = new Set(cash.map(positionKey))
  const suggestions = positions.list.filter(
    (p) => p.suggested && !chosenKeys.has(positionKey(p.name)),
  )

  const setRule = (i, change) =>
    setRules((prev) => prev.map((r, j) => (j === i ? { ...r, ...change } : r)))

  // Shown under the steps; the server checks the same things on save.
  const parsed = rules.map((r) => ({
    after_months: Number(r.after_months),
    percent: Number(r.percent),
  }))
  const sorted = [...parsed].sort((a, b) => a.after_months - b.after_months)
  const rulesProblem = (() => {
    if (!rules.length) return 'Add at least one release step.'
    if (rules.some((r) => r.after_months === '' || r.percent === '')) return 'Fill in every step.'
    if (
      parsed.some(
        (r) => !Number.isInteger(r.after_months) || r.after_months < 0 || r.after_months > 120,
      )
    )
      return 'Months must be whole numbers from 0 to 120.'
    if (parsed.some((r) => !Number.isInteger(r.percent) || r.percent < 1 || r.percent > 100))
      return 'Shares must be whole percentages from 1 to 100.'
    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i].after_months === sorted[i - 1].after_months)
        return 'Two steps have the same number of months.'
      if (sorted[i].percent <= sorted[i - 1].percent)
        return 'Each later step must release a larger share.'
    }
    if (sorted[sorted.length - 1].percent !== 100)
      return 'The last step must release the full amount (100%).'
    return ''
  })()

  const save = async () => {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const result = await saveCiSettings({
        accessToken,
        settings: {
          cash_positions: cash,
          release_rules: parsed,
          require_direct_move: direct,
          approvers: approvers.map((a) => a.user),
          finance_users: finance.map((f) => f.user),
        },
      })
      setNotice(result.message || 'Settings saved.')
      setMeta({ by: 'you', at: new Date().toISOString() })
      refreshCiContext(accessToken)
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
    <CCard className="zb-mc zb-ma zb-ci">
      <CCardHeader>
        <strong>Cash Indemnity settings</strong>
        <div className="small text-medium-emphasis">
          An employee who moved from a cash position to a non-cash one can request the cash
          indemnity accumulated while in cash. HR (any admin) checks each request, one of the
          approvers approves it, then Finance enters the accumulated amount and approves the
          payment.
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

        <h2 className="h6">Cash positions</h2>
        <p className="small text-medium-emphasis mb-2">
          Search the positions in HRIS and tick the ones that handle cash (for example CSO I, CSO
          II, Cashier, CSO III - Cash). An employee can request when their current position is not
          one of these and the position before it is. A move from one cash position to another does
          not count.
        </p>
        <div className="mb-2 d-flex flex-wrap">
          {cash.length ? (
            cash.map((p) => <Chip key={p} text={p} onRemove={() => toggleCash(p)} />)
          ) : (
            <span className="small text-danger">
              No cash positions yet — nobody can request cash indemnity.
            </span>
          )}
        </div>
        <CRow className="mb-2">
          <CCol md={8}>
            {positions.error ? (
              <CAlert color="warning" className="py-2 small mb-0">
                {positions.error} The positions chosen above are kept; try again later to add more.
              </CAlert>
            ) : positions.list.length ? (
              <PositionPicker positions={positions.list} chosen={cash} onToggle={toggleCash} />
            ) : positions.loaded ? (
              <div className="small text-medium-emphasis">HRIS lists no positions.</div>
            ) : (
              <div className="small text-medium-emphasis">
                <CSpinner size="sm" className="me-2" />
                Reading positions from HRIS…
              </div>
            )}
          </CCol>
        </CRow>
        {suggestions.length ? (
          <div className="zb-ci-suggest mb-4">
            <span className="small text-medium-emphasis me-1">
              HRIS positions that look like cash positions:
            </span>
            {suggestions.slice(0, 40).map((p) => (
              <button
                type="button"
                key={p.name}
                className="zb-ci-suggest-chip"
                onClick={() => toggleCash(p.name)}
              >
                + {p.name}
              </button>
            ))}
          </div>
        ) : (
          <div className="mb-4" />
        )}

        <h2 className="h6">How much, and when</h2>
        <p className="small text-medium-emphasis mb-2">
          The share of the accumulated amount an employee can request after this many full months in
          the new position. A later request gets the rest: with half after 6 months and the full
          amount after 12, someone who took half at 7 months can request the other half at 12. Use 0
          months to allow a share straight after the move.
        </p>
        {rules.map((r, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <div className="zb-ci-step" key={i}>
            <div className="input-group">
              <span className="input-group-text">After</span>
              <CFormInput
                type="number"
                min={0}
                max={120}
                aria-label="Months in the new position"
                value={r.after_months}
                onChange={(e) => setRule(i, { after_months: e.target.value })}
              />
              <span className="input-group-text">months</span>
            </div>
            <div className="input-group">
              <CFormInput
                type="number"
                min={1}
                max={100}
                aria-label="Share released"
                value={r.percent}
                onChange={(e) => setRule(i, { percent: e.target.value })}
              />
              <span className="input-group-text">% in all</span>
            </div>
            <CButton
              color="secondary"
              variant="ghost"
              aria-label="Remove step"
              disabled={rules.length <= 1}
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
          className="mb-2"
          disabled={rules.length >= 6}
          onClick={() => setRules((prev) => [...prev, { after_months: '', percent: '' }])}
        >
          + Add step
        </CButton>
        <div className={`small mb-3 ${rulesProblem ? 'text-danger' : 'text-medium-emphasis'}`}>
          {rulesProblem || rulesSentence(sorted)}
        </div>

        <CFormSwitch
          id="ci-direct"
          className="mb-1"
          label="Only when the move out of cash is the latest move"
          checked={direct}
          onChange={(e) => setDirect(e.target.checked)}
        />
        <p className="small text-medium-emphasis mb-4">
          {direct
            ? 'On: the position right before the current one must be a cash position. Someone who moved on again (cash → non-cash → another non-cash) cannot request.'
            : 'Off: the latest move out of cash counts even after further non-cash moves; the months are counted from that move.'}
        </p>

        <h2 className="h6">Approvers (&quot;Approved by&quot;)</h2>
        <p className="small text-medium-emphasis mb-1">
          Up to two people. Either one approves a request after HR has checked it; whoever checked a
          request cannot also approve it.
        </p>
        <p className="small zb-ci-shared mb-2">
          {shared.approvers || 'Shared by Marriage Allowance and Cash Indemnity.'} Changing them
          here changes them there too.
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
          They enter the accumulated cash indemnity (core banking does not give it) and approve the
          payment. Any one of them may act.
        </p>
        <p className="small zb-ci-shared mb-2">
          {shared.finance_users ||
            'Shared by Medical Reimbursement, Marriage Allowance and Cash Indemnity.'}{' '}
          Changing them here changes them there too.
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
          <CButton color="danger" disabled={saving || !!rulesProblem} onClick={save}>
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
PositionPicker.propTypes = {
  positions: PropTypes.array.isRequired,
  chosen: PropTypes.array.isRequired,
  onToggle: PropTypes.func.isRequired,
}

export default CashIndemnitySettings
