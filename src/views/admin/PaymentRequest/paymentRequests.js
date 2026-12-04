// Payment Request — the four employee payment requests planned for the
// portal. One list drives the sidebar (_nav.js), the routes (routes.js) and the
// "coming soon" page. `live` ones have their own module (Marriage Allowance:
// views/admin/MarriageAllowance, Cash Indemnity: views/admin/CashIndemnity);
// the rest still open the "coming soon" page.
import { cilHeart, cilMoney, cilPeople, cilShieldAlt } from '@coreui/icons'

export const PAYMENT_REQUESTS = [
  {
    slug: 'marriage-allowance',
    title: 'Marriage Allowance',
    summary: 'Request the marriage allowance.',
    icon: cilHeart,
    live: true,
  },
  {
    slug: 'cash-indemnity',
    title: 'Cash Indemnity',
    summary: 'Request your cash indemnity payment.',
    icon: cilShieldAlt,
    live: true,
  },
  {
    slug: 'cost-sharing',
    title: 'Cost Sharing',
    summary: 'Request a cost-sharing payment.',
    icon: cilMoney,
  },
  {
    slug: 'funeral-expense',
    title: 'Funeral Expense',
    summary: 'Request support for funeral expenses.',
    icon: cilPeople,
  },
]

export const paymentRequestPath = (slug) => `/payment-request/${slug}`

export const paymentRequestAt = (pathname) =>
  PAYMENT_REQUESTS.find((p) => paymentRequestPath(p.slug) === pathname) || PAYMENT_REQUESTS[0]
