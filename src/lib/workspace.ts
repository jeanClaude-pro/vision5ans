import { useLocation } from 'react-router-dom'
import { useSession } from '../stores/session'
import type { Role } from './types'

/**
 * A partner's personal space is the whole app. A superadmin, who is a member too, has theirs under /me, next
 * to the management space, so the same pages serve both without a second account. An admin does not save or
 * borrow: under /me they only find the record of what they did before.
 */
export const personalBase = (role: Role | undefined) => (role === 'PARTNER' ? '' : '/me')

/** Path inside the signed-in person's personal space, such as `/loans/new` or `/me/loans/new`. */
export function usePersonalPath() {
  const role = useSession((s) => s.me?.user.role)
  const base = personalBase(role)
  return (path: string) => (base && path === '/' ? base : `${base}${path}`)
}

/** True when a staff member is looking at their own money rather than managing others'. */
export function useInPersonalSpace() {
  const { pathname } = useLocation()
  return pathname === '/me' || pathname.startsWith('/me/')
}
