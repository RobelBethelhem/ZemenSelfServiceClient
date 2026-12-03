import React, { forwardRef, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { CAlert, CButton, CFormSwitch, CSpinner } from '@coreui/react'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import { fetchMaCertificate } from '../../../api/marriageAllowance'
import logoImage from '../Letters/logo.png'
import social from '../Letters/social.png'
import watermarkImage from '../Letters/watermark.png'
import boolImage from '../Letters/bool.png'
import signatureImage from '../Letters/nuru_signature.png'
import { eatDayOf, fmtLetterDay, spouseName, wordsFor } from './maMeta'

// The letter HR sends Finance once a marriage allowance is approved: same
// letterhead as the other letters, a memo block (Date / To / From / Subject)
// with the director's signature beside "From", and the request in one
// paragraph. Printed or saved on its own or together with the employee's
// marriage certificate (an image goes in as a page; a PDF's pages are drawn
// in, up to MAX_PDF_PAGES).

const MAX_PDF_PAGES = 10

const Letter = forwardRef(function Letter({ request: r, letterhead }, ref) {
  const w = wordsFor(r.gender)
  const date = fmtLetterDay(eatDayOf(r.approved_at || r.updated_at))
  return (
    <div ref={ref} className="zb-ma-letter">
      {letterhead ? (
        <>
          <div className="zb-ma-letter-rule" />
          <div
            className="zb-ma-letter-watermark"
            style={{ backgroundImage: `url(${watermarkImage})` }}
          />
          <img className="zb-ma-letter-logo" src={logoImage} alt="Zemen Bank" />
        </>
      ) : null}

      <div className="zb-ma-letter-ref">Ref. No.: {r.reference_number}</div>

      <div className="zb-ma-letter-body">
        <table className="zb-ma-memo">
          <tbody>
            <tr>
              <th>Date:</th>
              <td>{date}</td>
            </tr>
            <tr>
              <th>To:</th>
              <td>Director, Finance and Investor&apos;s Relation Department</td>
            </tr>
            <tr>
              <th>From:</th>
              <td>
                Director, Performance Mgt. and Employee Services Dep&apos;t
                <img className="zb-ma-letter-sign" src={signatureImage} alt="Signature" />
              </td>
            </tr>
            <tr>
              <th>Subject:</th>
              <td>
                <strong className="zb-ma-letter-subject">Marriage Allowance</strong>
              </td>
            </tr>
          </tbody>
        </table>

        <p className="zb-ma-letter-text">
          Our permanent employee, {w.title} <strong>{r.employee_name}</strong> ({r.position}) has
          presented a marriage certificate, showing {w.pronoun} has concluded marriage with{' '}
          {w.spouseTitle} <strong>{spouseName(r)}</strong> on{' '}
          <strong>{fmtLetterDay(r.marriage_date)}</strong>. This is therefore, to request you to pay
          the marriage allowance per the revised benefit &amp; allowance manual of the Bank.
        </p>

        <p className="zb-ma-letter-regards">Regards</p>

        <div className="zb-ma-letter-attach">
          <div>
            <strong>Attachment:</strong> -
          </div>
          <div className="zb-ma-letter-attach-item">✓ copy of marriage certificate</div>
        </div>
      </div>

      {letterhead ? (
        <>
          <div className="zb-ma-letter-footer">
            <strong>
              ዘመን ባንክ አ.ማ. / Zemen bank S.C.
              <br />
              Ras Abebe Aregay St.
              <br />
              P.O.Box 1212 Addis Ababa, Ethiopia
              <br />
              SWIFT Code: ZEMEETAA
              <br />
              Call Center 6500
              <br />
              info@zemenbank.com
              <br />
              <span className="is-red">www.zemenbank.com</span>
            </strong>
            <div className="zb-ma-letter-social">
              <img src={social} alt="" />
              <span className="is-red">DRIVING THE FUTURE FINANCIAL SERVICES EXPERIENCE</span>
            </div>
          </div>
          <img className="zb-ma-letter-bool" src={boolImage} alt="" />
        </>
      ) : null}
    </div>
  )
})

// --- turning pages into images ---------------------------------------------------

const readDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('The certificate could not be read.'))
    reader.readAsDataURL(blob)
  })

const imageSize = (src) =>
  new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight })
    img.onerror = () => resolve({ w: 1, h: 1.414 })
    img.src = src
  })

// The letter as an A4 image. Captured from a copy placed off-screen, so the
// modal's scrolling cannot shift or crop it.
const letterImage = async (node) => {
  const holder = document.createElement('div')
  holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;background:#fff;'
  const copy = node.cloneNode(true)
  holder.appendChild(copy)
  document.body.appendChild(holder)
  try {
    await Promise.all(
      Array.from(copy.querySelectorAll('img')).map((img) =>
        img.decode ? img.decode().catch(() => {}) : Promise.resolve(),
      ),
    )
    const canvas = await html2canvas(copy, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      scrollX: 0,
      scrollY: 0,
      width: copy.offsetWidth,
      height: copy.offsetHeight,
    })
    return { src: canvas.toDataURL('image/png'), full: true }
  } finally {
    holder.remove()
  }
}

// One PDF worker for the page's lifetime. It is bundled by Vite as a plain .js
// worker: a raw pdf.worker.mjs file would need an .mjs MIME type on IIS.
let pdfWorker = null

const pdfImages = async (blob) => {
  const [pdfjs, { default: PdfWorker }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?worker'),
  ])
  if (!pdfWorker) pdfWorker = new PdfWorker()
  pdfjs.GlobalWorkerOptions.workerPort = pdfWorker
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise
  const pages = []
  try {
    for (let i = 1; i <= Math.min(doc.numPages, MAX_PDF_PAGES); i += 1) {
      const page = await doc.getPage(i)
      const viewport = page.getViewport({ scale: 2 })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
      pages.push({ src: canvas.toDataURL('image/jpeg', 0.92), w: canvas.width, h: canvas.height })
    }
    return { pages, skipped: Math.max(0, doc.numPages - MAX_PDF_PAGES) }
  } finally {
    doc.destroy()
  }
}

const certificateImages = async (accessToken, id) => {
  const file = await fetchMaCertificate({ accessToken, id })
  URL.revokeObjectURL(file.url)
  if (file.type === 'application/pdf') return pdfImages(file.blob)
  const src = await readDataUrl(file.blob)
  return { pages: [{ src, ...(await imageSize(src)) }], skipped: 0 }
}

const PRINT_STYLE = `
@page { size: A4; margin: 0; }
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { background: #fff; }
.page { width: 210mm; height: 297mm; overflow: hidden; display: flex; align-items: center;
  justify-content: center; break-after: page; page-break-after: always; }
.page:last-child { break-after: auto; page-break-after: auto; }
.page img { max-width: 190mm; max-height: 277mm; object-fit: contain; }
.page.full img { width: 210mm; height: 297mm; max-width: none; max-height: none; object-fit: fill; }
.wait { font: 16px sans-serif; color: #555; padding: 40px; }
@media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
`

// Prints once every image has loaded, then closes the window.
const PRINT_SCRIPT = `
(function () {
  var imgs = Array.prototype.slice.call(document.images);
  var left = imgs.length;
  var go = function () { setTimeout(function () { window.focus(); window.print(); }, 200); };
  window.onafterprint = function () { window.close(); };
  if (!left) return go();
  imgs.forEach(function (img) {
    if (img.complete) { if (--left === 0) go(); }
    else img.onload = img.onerror = function () { if (--left === 0) go(); };
  });
})();
`

const writePrintWindow = (win, title, pages) => {
  const body = pages
    .map((p) => `<div class="page${p.full ? ' full' : ''}"><img src="${p.src}" alt=""></div>`)
    .join('')
  win.document.open()
  win.document.write(
    `<!DOCTYPE html><html><head><title>${title}</title><style>${PRINT_STYLE}</style></head><body>${body}<script>${PRINT_SCRIPT}</script></body></html>`,
  )
  win.document.close()
}

const savePdf = (pages, fileName) => {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  pages.forEach((p, i) => {
    if (i > 0) pdf.addPage()
    const type = p.src.startsWith('data:image/png') ? 'PNG' : 'JPEG'
    if (p.full) {
      pdf.addImage(p.src, type, 0, 0, 210, 297)
      return
    }
    const fit = Math.min(190 / p.w, 277 / p.h)
    const w = p.w * fit
    const h = p.h * fit
    pdf.addImage(p.src, type, (210 - w) / 2, (297 - h) / 2, w, h)
  })
  pdf.save(fileName)
}

// --- the view -----------------------------------------------------------------------

const MarriageAllowanceLetter = ({ request, accessToken }) => {
  const letterRef = useRef(null)
  const [letterhead, setLetterhead] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  const title = `Marriage Allowance ${request.reference_number || ''}`.trim()
  const fileName = `Marriage_Allowance_${String(request.reference_number || request._id).replace(/[^\w-]+/g, '_')}.pdf`

  const buildPages = async (withCertificate) => {
    const pages = [await letterImage(letterRef.current)]
    if (withCertificate) {
      const cert = await certificateImages(accessToken, request._id)
      pages.push(...cert.pages)
      if (cert.skipped) {
        setNote(
          `Only the first ${MAX_PDF_PAGES} pages of the certificate were added; open the certificate to see the rest.`,
        )
      }
    }
    return pages
  }

  const run = async (kind, withCertificate) => {
    setBusy(kind)
    setError('')
    setNote('')
    // Opened straight away, inside the click, so the browser does not block it.
    const win = kind === 'print' ? window.open('', '_blank') : null
    if (kind === 'print') {
      if (!win) {
        setBusy('')
        setError('The print window was blocked. Allow pop-ups for this site and try again.')
        return
      }
      win.document.write(
        `<!DOCTYPE html><html><head><title>${title}</title><style>${PRINT_STYLE}</style></head><body><div class="wait">Preparing the letter…</div></body></html>`,
      )
    }
    try {
      const pages = await buildPages(withCertificate)
      if (kind === 'print') writePrintWindow(win, title, pages)
      else savePdf(pages, fileName)
    } catch (e) {
      if (win) win.close()
      setError(e.message || 'The letter could not be prepared.')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="zb-ma-letter-view">
      <div className="zb-ma-letter-tools">
        <CButton color="primary" disabled={!!busy} onClick={() => run('print', false)}>
          {busy === 'print' ? <CSpinner size="sm" className="me-2" /> : null}
          Print letter
        </CButton>
        <CButton
          color="primary"
          variant="outline"
          disabled={!!busy}
          onClick={() => run('print', true)}
        >
          Print letter + certificate
        </CButton>
        <CButton
          color="success"
          variant="outline"
          disabled={!!busy}
          onClick={() => run('pdf', true)}
        >
          {busy === 'pdf' ? <CSpinner size="sm" className="me-2" /> : null}
          Save as PDF (with certificate)
        </CButton>
        <CFormSwitch
          id={`ma-letterhead-${request._id}`}
          label="Without letterhead"
          checked={!letterhead}
          onChange={(e) => setLetterhead(!e.target.checked)}
        />
      </div>
      {error ? (
        <CAlert color="danger" className="py-2">
          {error}
        </CAlert>
      ) : null}
      {note ? (
        <CAlert color="warning" className="py-2">
          {note}
        </CAlert>
      ) : null}
      <div className="zb-ma-letter-scroll">
        <Letter ref={letterRef} request={request} letterhead={letterhead} />
      </div>
    </div>
  )
}

Letter.propTypes = {
  request: PropTypes.object.isRequired,
  letterhead: PropTypes.bool,
}
MarriageAllowanceLetter.propTypes = {
  request: PropTypes.object.isRequired,
  accessToken: PropTypes.string,
}

export default MarriageAllowanceLetter
