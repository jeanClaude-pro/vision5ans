import { create } from 'zustand'
import type { Me } from '../lib/types'

/** Kept in memory only. The real session is an HttpOnly cookie that scripts cannot read. */
export const useSession = create<{
  me: Me | null
  /** starting: asking the server. unavailable: no answer, which says nothing about the session. */
  status: 'starting' | 'unavailable' | 'signed-in' | 'signed-out'
  /** The session ended by itself: the sign-in page says so. */
  expired: boolean
  /** It ended because nobody used the app for ten minutes. */
  idle: boolean
}>(() => ({ me: null, status: 'starting', expired: false, idle: false }))

/** The signed-in user. Only call it below the route guard. */
export const useMe = () => useSession((s) => s.me!)
