import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { fetchCiContext } from '../../../api/cashIndemnity'

// Who the signed-in person is in the cash indemnity flow (HR / approver /
// finance) and how many requests wait for them. The sidebar and the screens
// share one copy; screens call refreshCiContext after acting so the sidebar's
// count follows.

const EMPTY = {
  ready: false,
  flags: { hr: false, approver: false, finance: false },
  pending: { check: 0, approval: 0, finance: 0 },
  approvers_configured: false,
  finance_configured: false,
  positions_configured: false,
}

let state = EMPTY
let loadedFor = null
const listeners = new Set()

const publish = (next) => {
  state = next
  listeners.forEach((fn) => fn(next))
}

export const refreshCiContext = async (accessToken) => {
  if (!accessToken) return
  loadedFor = accessToken
  try {
    const data = await fetchCiContext({ accessToken })
    publish({ ...EMPTY, ...data, ready: true })
  } catch (e) {
    // Fail quiet: no inbox link is the safe default.
    publish({ ...EMPTY, ready: true })
  }
}

export const useCiContext = () => {
  const accessToken = useSelector((s) => s.user.accessToken)
  const [value, setValue] = useState(state)

  useEffect(() => {
    listeners.add(setValue)
    setValue(state)
    return () => listeners.delete(setValue)
  }, [])

  useEffect(() => {
    if (accessToken && loadedFor !== accessToken) refreshCiContext(accessToken)
  }, [accessToken])

  return value
}

// What the sidebar needs: whether to show the inbox, and how many wait in it.
export const ciNavFor = (ctx) => {
  const { flags, pending } = ctx
  const inbox = flags.hr || flags.approver || flags.finance
  const waiting =
    (flags.hr ? pending.check : 0) +
    (flags.approver ? pending.approval : 0) +
    (flags.finance ? pending.finance : 0)
  return { inbox, waiting }
}
