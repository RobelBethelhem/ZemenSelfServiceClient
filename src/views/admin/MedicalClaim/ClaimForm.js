import React, { useCallback, useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import {
  CAlert,
  CBadge,
  CButton,
  CCol,
  CFormInput,
  CFormLabel,
  CFormTextarea,
  CRow,
  CSpinner,
} from '@coreui/react'
import { fetchClaimIdentity, submitClaim } from '../../../api/medicalClaim'
import {
  ACCEPT_ATTR,
  ACCEPTED_TYPES,
  BENEFICIARIES,
  MAX_FILE_BYTES,
  MAX_FILES_PER_SEND,
  MAX_UPLOAD_BYTES,
  SERVICES,
  documentLabel,
  documentsFor,
  fmtMoney,
  fmtSize,
  requiredKinds,
  todayEat,
} from './claimMeta'

// New claim, or amend-and-resend of a returned one (`claim` given). The
// documents asked for follow what was ticked under "What did you pay for".

// The employee's name, ID and department exactly as HRIS has them — what the
// claim will carry. The server reads HRIS again on sending; this only shows it.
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
  const me = state.data
  return (
    <section className="zb-mc-me" aria-label="Employee details from HRIS">
      <div className="zb-mc-me-head">
        <span>Employee</span>
        <span className="zb-mc-me-src">From HRIS</span>
      </div>
      <dl>
        <div>
          <dt>Name</dt>
          <dd>{me.name}</dd>
        </div>
        <div>
          <dt>Employee ID</dt>
          <dd>{me.employee_id || '—'}</dd>
        </div>
        <div>
          <dt>Department</dt>
          <dd>{me.department || '—'}</dd>
        </div>
      </dl>
    </section>
  )
}

const UploadRow = ({
  doc,
  required,
  existing,
  removed,
  onToggleExisting,
  added,
  onAdd,
  onRemoveNew,
}) => {
  const input = useRef(null)
  const keptCount = existing.filter((a) => !removed.includes(a._id)).length
  const ok = keptCount + added.length > 0
  return (
    <div className={`zb-mc-upload${required ? (ok ? ' is-ok' : ' is-missing') : ''}`}>
      <div className="zb-mc-upload-head">
        <div>
          <strong>{doc.label}</strong>{' '}
          {required ? (
            <CBadge color={ok ? 'success' : 'danger'}>{ok ? 'Attached' : 'Required'}</CBadge>
          ) : (
            <CBadge color="secondary">Optional</CBadge>
          )}
          <small>{doc.hint}</small>
        </div>
        <CButton
          size="sm"
          color="secondary"
          variant="outline"
          onClick={() => input.current && input.current.click()}
        >
          + Add file
        </CButton>
        <input
          ref={input}
          type="file"
          accept={ACCEPT_ATTR}
          multiple
          hidden
          onChange={(e) => {
            onAdd(Array.from(e.target.files || []))
            e.target.value = ''
          }}
        />
      </div>
      {existing.length || added.length ? (
        <div className="zb-mc-chip-files">
          {existing.map((a) => {
            const isRemoved = removed.includes(a._id)
            return (
              <span key={a._id} className={`zb-mc-file${isRemoved ? ' is-removed' : ''}`}>
                <span title={a.filename}>{a.filename}</span>
                <button
                  type="button"
                  aria-label={isRemoved ? `Keep ${a.filename}` : `Remove ${a.filename}`}
                  title={isRemoved ? 'Keep' : 'Remove'}
                  onClick={() => onToggleExisting(a._id)}
                >
                  {isRemoved ? '↺' : '×'}
                </button>
              </span>
            )
          })}
          {added.map((f, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <span key={`${f.name}-${i}`} className="zb-mc-file">
              <span title={f.name}>
                {f.name} · {fmtSize(f.size)}
              </span>
              <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onRemoveNew(i)}>
                ×
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}

const ClaimForm = ({ accessToken, coverage, claim, onDone, onCancel }) => {
  const amending = !!claim
  const [beneficiary, setBeneficiary] = useState(claim ? claim.beneficiary : 'self')
  const [beneficiaryName, setBeneficiaryName] = useState(claim ? claim.beneficiary_name || '' : '')
  const [serviceDate, setServiceDate] = useState(claim ? claim.service_date : '')
  const [facility, setFacility] = useState(claim ? claim.facility_name : '')
  const [services, setServices] = useState(claim ? claim.services || [] : [])
  const [amount, setAmount] = useState(claim ? String(claim.amount_claimed) : '')
  const [description, setDescription] = useState(claim ? claim.description || '' : '')
  const [note, setNote] = useState('')
  const [newFiles, setNewFiles] = useState({})
  const [removed, setRemoved] = useState([])
  const [fileError, setFileError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [identity, setIdentity] = useState({ loading: true })

  const loadIdentity = useCallback(async () => {
    setIdentity({ loading: true })
    try {
      setIdentity({ data: await fetchClaimIdentity({ accessToken }) })
    } catch (e) {
      // The current backend answers /me with 200, 404 or 503. A 400 ("A valid
      // claim id is required") means the server is still running the version
      // before /me existed, which routes "me" to /:id.
      setIdentity({
        error:
          e.status === 400
            ? 'The portal server has not been restarted since the last update, so your HRIS details cannot be read yet. Please ask IT to restart the portal backend, then try again.'
            : e.message || 'Your details could not be read from HRIS.',
        status: e.status,
      })
    }
  }, [accessToken])

  useEffect(() => {
    loadIdentity()
  }, [loadIdentity])

  // The server refuses a claim it cannot match to an HRIS record.
  const identityOk = !!identity.data

  const pct = beneficiary === 'self' ? coverage.self : coverage.family
  const amountNum = Number(String(amount).replace(/,/g, ''))
  const refund = Number.isFinite(amountNum) && amountNum > 0 ? Math.round(amountNum * pct) / 100 : 0

  const existingOf = (kind) =>
    claim ? (claim.attachments || []).filter((a) => a.kind === kind) : []
  const addedOf = (kind) => newFiles[kind] || []
  const allNew = Object.values(newFiles).flat()

  const toggleService = (key) =>
    setServices((prev) => (prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key]))

  const addFiles = (kind, files) => {
    setFileError('')
    const accepted = []
    for (const f of files) {
      const typeOk = ACCEPTED_TYPES.includes(f.type) || /\.(pdf|jpe?g|png|webp)$/i.test(f.name)
      if (!typeOk) {
        setFileError(`"${f.name}" is not a PDF, JPG, PNG or WEBP file.`)
        continue
      }
      if (f.size > MAX_FILE_BYTES) {
        setFileError(`"${f.name}" is ${fmtSize(f.size)}. Each file must be 5 MB or smaller.`)
        continue
      }
      accepted.push(f)
    }
    const after = allNew.length + accepted.length
    if (after > MAX_FILES_PER_SEND) {
      setFileError(`Attach at most ${MAX_FILES_PER_SEND} new files at a time.`)
      return
    }
    const bytes = [...allNew, ...accepted].reduce((sum, f) => sum + f.size, 0)
    if (bytes > MAX_UPLOAD_BYTES) {
      setFileError('These files are too large together (25 MB at most). Try smaller scans.')
      return
    }
    if (accepted.length)
      setNewFiles((prev) => ({ ...prev, [kind]: [...(prev[kind] || []), ...accepted] }))
  }

  const removeNew = (kind, index) =>
    setNewFiles((prev) => ({ ...prev, [kind]: (prev[kind] || []).filter((_, i) => i !== index) }))

  const toggleExisting = (id) =>
    setRemoved((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const validate = () => {
    if (beneficiary !== 'self' && !beneficiaryName.trim()) {
      return `Please write your ${beneficiary === 'spouse' ? 'spouse' : 'child'}'s full name.`
    }
    if (!serviceDate) return 'Please give the date of the treatment or purchase.'
    if (serviceDate > todayEat()) return 'The treatment date cannot be in the future.'
    if (!facility.trim()) return 'Please write where you were treated or bought the medicine.'
    if (!services.length) return 'Please tick what you paid for.'
    if (!(amountNum > 0)) return 'Please enter the total amount on your receipts.'
    const missing = requiredKinds(services).filter(
      (kind) =>
        existingOf(kind).filter((a) => !removed.includes(a._id)).length + addedOf(kind).length ===
        0,
    )
    if (missing.length)
      return `Please attach the ${missing.map((k) => documentLabel(k).toLowerCase()).join(', ')}.`
    return ''
  }

  const submit = async () => {
    const problem = validate()
    if (problem) {
      setError(problem)
      return
    }
    setBusy(true)
    setError('')
    try {
      // Only rows still shown are sent; a file for a service that was unticked
      // since is dropped.
      const shown = documentsFor(services).map((d) => d.key)
      const files = shown.flatMap((kind) => addedOf(kind).map((file) => ({ kind, file })))
      const result = await submitClaim({
        accessToken,
        id: amending ? claim._id : undefined,
        fields: {
          beneficiary,
          beneficiary_name: beneficiary === 'self' ? '' : beneficiaryName.trim(),
          service_date: serviceDate,
          facility_name: facility.trim(),
          services,
          amount_claimed: amountNum,
          description: description.trim(),
          ...(amending ? { note: note.trim() } : {}),
        },
        files,
        removeAttachments: amending ? removed : [],
      })
      onDone(result.data, result.message)
    } catch (e) {
      setError(e.message || 'The claim could not be sent.')
    } finally {
      setBusy(false)
    }
  }

  const required = requiredKinds(services)

  return (
    <div className="zb-mc">
      {amending && claim.last_rejection ? (
        <CAlert color="warning">
          <strong>Why it came back:</strong> {claim.last_rejection.reason}
        </CAlert>
      ) : null}

      <EmployeeCard state={identity} onRetry={loadIdentity} />

      <CFormLabel className="fw-semibold">Who was treated?</CFormLabel>
      <div className="zb-mc-who mb-3">
        {BENEFICIARIES.map((b) => {
          const rate = b.key === 'self' ? coverage.self : coverage.family
          return (
            <label key={b.key} className={beneficiary === b.key ? 'is-on' : ''}>
              <input
                type="radio"
                name="beneficiary"
                checked={beneficiary === b.key}
                onChange={() => setBeneficiary(b.key)}
              />
              <span>
                {b.label}
                <small>{rate}% refunded</small>
              </span>
            </label>
          )
        })}
      </div>

      {beneficiary !== 'self' ? (
        <div className="mb-3">
          <CFormLabel>{beneficiary === 'spouse' ? "Spouse's" : "Child's"} full name</CFormLabel>
          <CFormInput
            value={beneficiaryName}
            maxLength={150}
            onChange={(e) => setBeneficiaryName(e.target.value)}
          />
        </div>
      ) : null}

      <CRow className="g-3 mb-3">
        <CCol md={4}>
          <CFormLabel>Date of treatment or purchase</CFormLabel>
          <CFormInput
            type="date"
            value={serviceDate}
            max={todayEat()}
            onChange={(e) => setServiceDate(e.target.value)}
          />
        </CCol>
        <CCol md={8}>
          <CFormLabel>Where (hospital, clinic or pharmacy)</CFormLabel>
          <CFormInput
            value={facility}
            maxLength={200}
            onChange={(e) => setFacility(e.target.value)}
          />
        </CCol>
      </CRow>

      <CFormLabel className="fw-semibold">What did you pay for?</CFormLabel>
      <div className="zb-mc-services mb-3">
        {SERVICES.map((s) => (
          <label key={s.key} className={services.includes(s.key) ? 'is-on' : ''}>
            <input
              type="checkbox"
              checked={services.includes(s.key)}
              onChange={() => toggleService(s.key)}
            />
            <span>{s.label}</span>
          </label>
        ))}
      </div>

      <CRow className="g-3 mb-3">
        <CCol md={5}>
          <CFormLabel>Total amount on your receipts (ETB)</CFormLabel>
          <CFormInput
            inputMode="decimal"
            value={amount}
            placeholder="0.00"
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))}
          />
        </CCol>
        <CCol md={7} className="d-flex align-items-end">
          <div className="zb-mc-refund w-100">
            <span>You will be refunded</span>
            <strong>ETB {fmtMoney(refund)}</strong>
            <span className="text-medium-emphasis">({pct}%)</span>
          </div>
        </CCol>
      </CRow>

      <CFormLabel className="fw-semibold">Documents</CFormLabel>
      <div className="small text-medium-emphasis mb-2">
        PDF, JPG, PNG or WEBP · up to 5 MB each.{' '}
        {services.length ? '' : 'Tick what you paid for to see every document needed.'}
      </div>
      <div className="zb-mc-uploads mb-3">
        {documentsFor(services).map((doc) => (
          <UploadRow
            key={doc.key}
            doc={doc}
            required={required.includes(doc.key)}
            existing={existingOf(doc.key)}
            removed={removed}
            onToggleExisting={toggleExisting}
            added={addedOf(doc.key)}
            onAdd={(files) => addFiles(doc.key, files)}
            onRemoveNew={(i) => removeNew(doc.key, i)}
          />
        ))}
      </div>
      {fileError ? (
        <CAlert color="warning" className="py-2">
          {fileError}
        </CAlert>
      ) : null}

      <div className="mb-3">
        <CFormLabel>Notes for HR (optional)</CFormLabel>
        <CFormTextarea
          rows={2}
          maxLength={1000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      {amending ? (
        <div className="mb-3">
          <CFormLabel>What did you change? (optional)</CFormLabel>
          <CFormInput value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
        </div>
      ) : null}

      {error ? <CAlert color="danger">{error}</CAlert> : null}

      <div className="d-flex justify-content-end gap-2">
        <CButton color="secondary" variant="outline" disabled={busy} onClick={onCancel}>
          Cancel
        </CButton>
        <CButton
          color="danger"
          disabled={busy || !identityOk}
          title={identityOk ? undefined : 'Your HRIS details are needed to send a claim'}
          onClick={submit}
        >
          {busy ? <CSpinner size="sm" className="me-2" /> : null}
          {amending ? 'Send again to HR' : 'Send to HR'}
        </CButton>
      </div>
    </div>
  )
}

EmployeeCard.propTypes = {
  state: PropTypes.shape({
    loading: PropTypes.bool,
    error: PropTypes.string,
    status: PropTypes.number,
    data: PropTypes.object,
  }).isRequired,
  onRetry: PropTypes.func.isRequired,
}

UploadRow.propTypes = {
  doc: PropTypes.object.isRequired,
  required: PropTypes.bool,
  existing: PropTypes.arrayOf(PropTypes.object).isRequired,
  removed: PropTypes.arrayOf(PropTypes.string).isRequired,
  onToggleExisting: PropTypes.func.isRequired,
  added: PropTypes.arrayOf(PropTypes.object).isRequired,
  onAdd: PropTypes.func.isRequired,
  onRemoveNew: PropTypes.func.isRequired,
}

ClaimForm.propTypes = {
  accessToken: PropTypes.string,
  coverage: PropTypes.shape({ self: PropTypes.number, family: PropTypes.number }).isRequired,
  claim: PropTypes.object,
  onDone: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
}

export default ClaimForm
