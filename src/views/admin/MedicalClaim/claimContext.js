import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { fetchClaimContext } from '../../../api/medicalClaim'

// Who the signed-in person is in the reimbursement flow (HR / director /
// finance), how many claims wait for them, and the coverage rates. The sidebar
// and the claim screens share one copy; screens call refreshClaimContext after
// acting so the sidebar's count follows.

const EMPTY = {
  ready: false,
  flags: { hr: false, director: false, finance: false },
  pending: { hr: 0, director: 0, finance: 0 },
  coverage: { self: 100, family: 90 },
  director_configured: false,
}

let state = EMPTY
let loadedFor = null
const listeners = new Set()

const publish = (next) => {
  state = next
  listeners.forEach((fn) => fn(next))
}

export const refreshClaimContext = async (accessToken) => {
  if (!accessToken) return
  loadedFor = accessToken
  try {
    const data = await fetchClaimContext({ accessToken })
    publish({ ...EMPTY, ...data, ready: true })
  } catch (e) {
    // Fail quiet: no inbox link is the safe default.
    publish({ ...EMPTY, ready: true })
  }
}

export const useClaimContext = () => {
  const accessToken = useSelector((s) => s.user.accessToken)
  const [value, setValue] = useState(state)

  useEffect(() => {
    listeners.add(setValue)
    setValue(state)
    return () => listeners.delete(setValue)
  }, [])

  useEffect(() => {
    if (accessToken && loadedFor !== accessToken) refreshClaimContext(accessToken)
  }, [accessToken])

  return value
}

// What the sidebar needs: whether to show the inbox, and how many wait in it.
export const claimNavFor = (ctx) => {
  const { flags, pending } = ctx
  const inbox = flags.hr || flags.director || flags.finance
  const waiting =
    (flags.hr ? pending.hr : 0) +
    (flags.director ? pending.director : 0) +
    (flags.finance ? pending.finance : 0)
  return { inbox, waiting }
}
