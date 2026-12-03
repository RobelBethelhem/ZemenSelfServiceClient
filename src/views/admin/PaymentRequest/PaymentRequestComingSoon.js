import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import CIcon from '@coreui/icons-react'
import { PAYMENT_REQUESTS, paymentRequestAt, paymentRequestPath } from './paymentRequests'
import './paymentRequest.css'

// Payment Request pages while the module is under development: what the page
// will be for, that it is coming soon, and what to do meanwhile.

const PaymentRequestComingSoon = () => {
  const { pathname } = useLocation()
  const current = paymentRequestAt(pathname)

  return (
    <div className="zb-pr">
      <section className="zb-pr-hero">
        <div className="zb-pr-hero-icon" aria-hidden="true">
          <CIcon icon={current.icon} customClassName="zb-pr-svg" />
        </div>
        <div className="zb-pr-hero-text">
          <span className="zb-pr-chip">
            <span className="zb-pr-dot" aria-hidden="true" />
            Under development
          </span>
          <h1>{current.title}</h1>
          <p>{current.summary}</p>
        </div>
      </section>

      <section className="zb-pr-soon" aria-live="polite">
        <div className="zb-pr-gear" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <h2>Coming soon</h2>
        <p>
          We are building <strong>{current.title}</strong> requests into the portal. Soon you will
          apply here, attach your documents, follow each step, and get a notification when it is
          paid.
        </p>
        <p className="zb-pr-meanwhile">
          Until then, please request it from the HR team the usual way.
        </p>
      </section>

      <h2 className="zb-pr-list-title">Payment requests</h2>
      <div className="zb-pr-list">
        {PAYMENT_REQUESTS.map((p) => {
          const isCurrent = p.slug === current.slug
          return (
            <Link
              key={p.slug}
              to={paymentRequestPath(p.slug)}
              className={`zb-pr-card${isCurrent ? ' is-current' : ''}`}
              aria-current={isCurrent ? 'page' : undefined}
            >
              <span className="zb-pr-card-icon" aria-hidden="true">
                <CIcon icon={p.icon} customClassName="zb-pr-svg" />
              </span>
              <span className="zb-pr-card-text">
                <strong>{p.title}</strong>
                <small>{p.summary}</small>
              </span>
              <span className="zb-pr-card-tag">{p.live ? 'Open' : 'Soon'}</span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

export default PaymentRequestComingSoon
