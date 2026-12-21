import { describe, expect, it } from 'vitest'
import { PERSONAL, PHONE } from '../src/layouts/nav'
import { personalBase } from '../src/lib/workspace'

describe('personal space', () => {
  it('is the whole app for a partner and /me for staff', () => {
    expect(personalBase('PARTNER')).toBe('')
    expect(personalBase('ADMIN')).toBe('/me')
    expect(personalBase('SUPERADMIN')).toBe('/me')
  })
  it('offers staff their own money and the way back to management', () => {
    expect(PERSONAL.map((i) => i.to)).toEqual(['/me', '/me/savings', '/me/loans', '/me/activity', '/'])
  })
  it('gives admins the loan desk and keeps every phone bar at five items or fewer', () => {
    expect(PHONE.ADMIN.map((i) => i.to)).toContain('/loans')
    for (const items of [...Object.values(PHONE), PERSONAL]) expect(items.length).toBeLessThanOrEqual(5)
  })
})
