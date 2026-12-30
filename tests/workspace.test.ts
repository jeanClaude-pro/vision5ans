import { describe, expect, it } from 'vitest'
import { DESKTOP, MORE, PERSONAL, PHONE } from '../src/layouts/nav'
import { personalBase } from '../src/lib/workspace'

describe('personal space', () => {
  it('is the whole app for a partner and /me for staff', () => {
    expect(personalBase('PARTNER')).toBe('')
    expect(personalBase('ADMIN')).toBe('/me')
    expect(personalBase('SUPERADMIN')).toBe('/me')
  })
  it('offers a superadmin their own record and money, and the way back to management', () => {
    expect(PERSONAL.map((i) => i.to)).toEqual(['/me', '/me/fiche', '/me/savings', '/me/loans', '/'])
  })
  it('gives everyone their record, and staff the past', () => {
    expect(PHONE.PARTNER.map((i) => i.to)).toContain('/fiche')
    expect(PHONE.ADMIN.map((i) => i.to)).toContain('/history')
    expect(MORE.map((i) => i.to)).toContain('/history')
    // An admin does not contribute or borrow: nothing in their menus leads there.
    for (const list of [PHONE.ADMIN, DESKTOP.ADMIN]) expect(list.some((i) => i.to.startsWith('/me') || i.to === '/savings')).toBe(false)
  })
  it('gives admins the loan desk and keeps every phone bar at five items or fewer', () => {
    expect(PHONE.ADMIN.map((i) => i.to)).toContain('/loans')
    for (const items of [...Object.values(PHONE), PERSONAL]) expect(items.length).toBeLessThanOrEqual(5)
  })
})
