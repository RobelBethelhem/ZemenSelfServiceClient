import React, { useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { CAlert, CButton, CFormLabel, CFormTextarea, CSpinner } from '@coreui/react'
import { submitCi } from '../../../api/cashIndemnity'
import {
  ACCEPTED_TYPES,
  ACCEPT_ATTR,
  FILE_KINDS,
  MAX_FILE_BYTES,
  fmtDay,
  fmtSize,
  monthsWord,
  shareWord,
} from './ciMeta'

// New request, or fix-and-resend of a returned one (`request` given). The move
// out of cash and the share come from HRIS and the settings; the employee only
// attaches the two letters (and may add a note).

const UploadSlot = ({ kind, file, current, onPick, onClear }) => {
  const input = useRef(null)
  const ok = !!file || !!current
  return (
    <div className={`zb-mc-upload mb-3${ok ? ' is-ok' : ' is-missing'}`}>
      <div className="zb-mc-upload-head">
        <div>
          <strong>{kind.label}</strong>
          <small>
            {current && !file
              ? `Keep the current one (${current.filename}) or attach a new one.`
              : `${kind.hint} A PDF or a clear photo (JPG, PNG, WEBP), up to 5 MB.`}
          </small>
        </div>
        <CButton
          size="sm"
          color="secondary"
          variant="outline"
          onClick={() => input.current && input.current.click()}
        >
          {file ? 'Change file' : current ? 'Replace file' : '+ Attach file'}
        </CButton>
        <input
          ref={input}
          type="file"
          accept={ACCEPT_ATTR}
          hidden
          aria-label={kind.label}
          onChange={(e) => {
            onPick((e.target.files || [])[0])
            e.target.value = ''
          }}
        />
      </div>
      {file ? (
        <div className="zb-mc-chip-files">
          <span className="zb-mc-file">
            <span title={file.name}>
              {file.name} · {fmtSize(file.size)}
            </span>
            <button type="button" aria-label={`Remove ${file.name}`} onClick={onClear}>
              ×
            </button>
          </span>
        </div>
      ) : null}
    </div>
  )
}

const CashIndemnityForm = ({ accessToken, me, request, onDone, onCancel }) => {
  const amend = !!request
  const standing = (me && me.standing) || {}
  const exit = standing.exit || {}
  const cashPosts = exit.cash_positions || []

  const [files, setFiles] = useState({})
  const [note, setNote] = useState(amend ? request.employee_note || '' : '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const pick = (kind) => (picked) => {
    setError('')
    if (!picked) return
    if (!ACCEPTED_TYPES.includes(picked.type)) {
      setError(`"${picked.name}" is not a PDF, JPG, PNG or WEBP file.`)
      return
    }
    if (picked.size > MAX_FILE_BYTES) {
      setError('Each file must be 5 MB or smaller.')
      return
    }
    setFiles((f) => ({ ...f, [kind]: picked }))
  }

  const send = async () => {
    if (!amend) {
      const missing = FILE_KINDS.find((k) => !files[k.key])
      if (missing) {
        setError(`Please attach the ${missing.label.toLowerCase()}.`)
        return
      }
    }
    setBusy(true)
    setError('')
    try {
      const result = await submitCi({
        accessToken,
        id: amend ? request._id : undefined,
        files,
        note: note.trim(),
      })
      onDone(result.message)
    } catch (e) {
      setError(e.message || 'The request could not be sent.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="zb-ma zb-ci">
      {amend && request.last_return ? (
        <CAlert color="danger" className="py-2">
          <strong>Returned:</strong> {request.last_return.reason}
        </CAlert>
      ) : null}

      {standing.can_request ? (
        <div className="zb-ci-move mb-3">
          <div className="zb-ci-move-path">
            <span className="zb-ci-move-from">
              {cashPosts.length ? cashPosts[cashPosts.length - 1].position : ''}
              <small>Cash · until {fmtDay(exit.cash_to)}</small>
            </span>
            <span className="zb-ci-move-arrow" aria-hidden="true">
              →
            </span>
            <span className="zb-ci-move-to">
              {exit.new_position}
              <small>
                From {fmtDay(exit.new_position_from)} · {monthsWord(standing.months_in_new)}
              </small>
            </span>
          </div>
          <div className="zb-ci-move-share">
            You are requesting <strong>{shareWord(standing.request_percent)}</strong>
            {standing.request_percent < 100 ? ` (${standing.request_percent}%)` : ''} of your
            accumulated cash indemnity. Finance enters the amount when approving.
          </div>
        </div>
      ) : null}

      <h3 className="h6 mb-2">Letters</h3>
      {FILE_KINDS.map((k) => (
        <UploadSlot
          key={k.key}
          kind={k}
          file={files[k.key]}
          current={amend ? request[k.key] : null}
          onPick={pick(k.key)}
          onClear={() => setFiles((f) => ({ ...f, [k.key]: undefined }))}
        />
      ))}

      <CFormLabel htmlFor="ci-note" className="small mb-1">
        Note to HR (optional)
      </CFormLabel>
      <CFormTextarea
        id="ci-note"
        rows={2}
        maxLength={1000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="mb-3"
      />

      {error ? (
        <CAlert color="danger" className="py-2">
          {error}
        </CAlert>
      ) : null}

      <div className="d-flex justify-content-end gap-2">
        <CButton color="secondary" variant="outline" disabled={busy} onClick={onCancel}>
          Cancel
        </CButton>
        <CButton color="danger" disabled={busy} onClick={send}>
          {busy ? <CSpinner size="sm" className="me-2" /> : null}
          {amend ? 'Send to HR again' : 'Send to HR'}
        </CButton>
      </div>
    </div>
  )
}

UploadSlot.propTypes = {
  kind: PropTypes.object.isRequired,
  file: PropTypes.object,
  current: PropTypes.object,
  onPick: PropTypes.func.isRequired,
  onClear: PropTypes.func.isRequired,
}
CashIndemnityForm.propTypes = {
  accessToken: PropTypes.string,
  me: PropTypes.object,
  request: PropTypes.object,
  onDone: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
}

export default CashIndemnityForm
