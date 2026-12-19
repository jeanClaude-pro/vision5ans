import { create } from 'zustand'
import type { Me } from '../lib/types'

/** Kept in memory only. The real session is an HttpOnly cookie that scripts cannot read. */
export const useSession = create<{ me: Me | null; ready: boolean }>(() => ({ me: null, ready: false }))

/** The signed-in user. Only call it below the route guard. */
export const useMe = () => useSession((s) => s.me!)
