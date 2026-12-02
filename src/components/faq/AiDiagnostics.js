import React, { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { diagnoseZemenAi } from '../../api/zemenAi'

// Admins only, inside the Ask AI panel: asks the portal backend to check its
// own way to Zemen AI step by step (GET /ai/diagnose) and says plainly which
// side fails — the portal server, the network, or the Zemen AI server — with
// the exact error each step got. No log files needed.

const SOURCE = {
  none: { label: 'Working', tone: 'ok' },
  'zemen-ai': { label: 'The problem is on the Zemen AI server', tone: 'warn' },
  'portal-server': { label: 'The problem is on the portal server', tone: 'bad' },
  network: { label: 'The problem is the network between the two servers', tone: 'bad' },
}

const STEP_LABEL = {
  dns: 'Find Zemen AI (DNS)',
  tcp: 'Open a connection',
  tls: 'Check its certificate',
  chain: 'Download the missing CA certificate',
  tls_again: 'Check its certificate again',
  http: 'Ask a real question',
}

const fmtTime = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString()
}

const failureLine = (f) => {
  const what = f.status
    ? `HTTP ${f.status}${f.body ? ` — ${f.body}` : ''}`
    : `${f.stage || ''} ${f.code || ''} ${f.message || ''}`.trim()
  return `${f.source === 'zemen-ai' ? 'Zemen AI' : 'Portal server'}: ${what}`
}

const Step = ({ s }) => {
  const good = s.ok !== false
  return (
    <li className={`zb-ai-diag-step ${good ? 'is-ok' : 'is-bad'}`}>
      <span className="zb-ai-diag-mark" aria-hidden="true">
        {good ? '✓' : '✗'}
      </span>
      <div className="zb-ai-diag-step-body">
        <div className="zb-ai-diag-step-title">
          {STEP_LABEL[s.step] || s.step}
          {typeof s.ms === 'number' ? <small> · {s.ms} ms</small> : null}
        </div>
        {s.result ? <div>{s.result}</div> : null}
        {s.error ? (
          <code>
            {s.error.code ? `${s.error.code}: ` : ''}
            {s.error.message}
          </code>
        ) : null}
        {s.certificate ? (
          <div className="zb-ai-diag-kv">
            <span>Issued to</span> {s.certificate.subject || '—'}
            <br />
            <span>Issued by</span> {s.certificate.issuer || '—'}
            <br />
            <span>Valid until</span> {s.certificate.valid_to || '—'}
          </div>
        ) : null}
        {s.step === 'http' && s.certificate_check_skipped ? (
          <div className="zb-ai-diag-note">Certificate check skipped for this test only.</div>
        ) : null}
        {s.body ? <pre>{s.body.slice(0, 600)}</pre> : null}
      </div>
    </li>
  )
}

const AiDiagnostics = ({ accessToken, onClose }) => {
  const [state, setState] = useState({ loading: true })
  const [copied, setCopied] = useState(false)

  const run = useCallback(async () => {
    setState({ loading: true })
    setCopied(false)
    try {
      setState({ data: await diagnoseZemenAi({ accessToken }) })
    } catch (e) {
      setState({ error: e.message, outdated: !!e.outdated })
    }
  }, [accessToken])

  useEffect(() => {
    run()
  }, [run])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(state.data, null, 2))
      setCopied(true)
    } catch (e) {
      setCopied(false)
    }
  }

  const d = state.data
  const verdict = d && (SOURCE[d.verdict.source] || SOURCE['portal-server'])

  return (
    <div className="zb-ai-diag">
      <div className="zb-ai-diag-head">
        <strong>Connection check</strong>
        <div>
          {d ? (
            <button type="button" onClick={copy}>
              {copied ? 'Copied' : 'Copy report'}
            </button>
          ) : null}
          <button type="button" onClick={run} disabled={state.loading}>
            Run again
          </button>
          <button type="button" onClick={onClose}>
            Back to chat
          </button>
        </div>
      </div>

      {state.loading ? (
        <div className="zb-ai-diag-wait">
          <span className="zb-ai-typing">
            <span />
            <span />
            <span />
          </span>
          Checking the way from the portal server to Zemen AI… (up to 30 seconds)
        </div>
      ) : null}

      {state.outdated ? (
        <div className="zb-ai-diag-verdict is-bad">
          <div className="zb-ai-diag-verdict-title">
            The portal backend is still the old version
          </div>
          It has no connection check yet, so the update has not taken effect. Restart the portal
          backend site in IIS (or recycle its application pool), then run the check again.
        </div>
      ) : null}

      {state.error && !state.outdated ? (
        <div className="zb-ai-diag-verdict is-bad">{state.error}</div>
      ) : null}

      {d ? (
        <>
          <div className={`zb-ai-diag-verdict is-${verdict.tone}`}>
            <div className="zb-ai-diag-verdict-title">{verdict.label}</div>
            {d.verdict.summary}
          </div>
          {d.verdict.restart ? (
            <div className="zb-ai-diag-verdict is-warn">{d.verdict.restart}</div>
          ) : null}

          <ol className="zb-ai-diag-steps">
            {d.steps.map((s) => (
              <Step key={s.step} s={s} />
            ))}
          </ol>

          <div className="zb-ai-diag-section">Portal backend</div>
          <div className="zb-ai-diag-kv">
            <span>Running</span> {d.build.running_commit}
            {d.build.restart_needed ? ` (folder has ${d.build.disk_commit} — restart needed)` : ''}
            <br />
            <span>Started</span> {fmtTime(d.build.started_at)}
            <br />
            <span>Node</span> {d.build.node}
            <br />
            <span>Zemen AI URL</span> {d.config.url}
            {d.config.address ? (
              <>
                <br />
                <span>Address</span> {d.config.address}
              </>
            ) : null}
            {d.config.ca_file ? (
              <>
                <br />
                <span>CA file</span> {d.config.ca_file}
              </>
            ) : null}
            <br />
            <span>CA files</span>{' '}
            {d.config.certificate_files && d.config.certificate_files.length
              ? d.config.certificate_files
                  .map((f) =>
                    f.error
                      ? `${f.file} (unreadable: ${f.error})`
                      : `${f.file} (${f.names.join(', ')})`,
                  )
                  .join('; ')
              : 'none in the backend certs folder'}
            {d.config.windows_store && d.config.windows_store.source !== 'none' ? (
              <>
                <br />
                <span>Windows store</span>{' '}
                {d.config.windows_store.error
                  ? `could not be read: ${d.config.windows_store.error}`
                  : `${d.config.windows_store.count} certificates`}
              </>
            ) : null}
            {d.config.downloaded_intermediates && d.config.downloaded_intermediates.length ? (
              <>
                <br />
                <span>Downloaded CA</span>{' '}
                {d.config.downloaded_intermediates.map((c) => c.name).join(', ')}
              </>
            ) : null}
            {d.config.tls_insecure ? (
              <>
                <br />
                <span>Certificate check</span> off (ZEMEN_AI_TLS_INSECURE)
              </>
            ) : null}
          </div>

          <div className="zb-ai-diag-section">
            Recent failed questions ({d.recent_failures.length})
          </div>
          {d.recent_failures.length ? (
            <ul className="zb-ai-diag-failures">
              {d.recent_failures.slice(0, 6).map((f) => (
                <li key={`${f.at}-${f.code || f.status}`}>
                  <small>{fmtTime(f.at)}</small>
                  <div>{failureLine(f)}</div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="zb-ai-diag-note">None since the backend last started.</div>
          )}
        </>
      ) : null}
    </div>
  )
}

Step.propTypes = { s: PropTypes.object.isRequired }
AiDiagnostics.propTypes = {
  accessToken: PropTypes.string,
  onClose: PropTypes.func.isRequired,
}

export default AiDiagnostics
