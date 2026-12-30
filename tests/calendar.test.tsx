import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Calendar } from '../src/features/agenda/Calendar'
import { addMonthsTo, gridOf } from '../src/lib/format'
import i18n from '../src/lib/i18n'

describe('the calendar', () => {
  beforeEach(async () => void (await i18n.changeLanguage('fr')))
  it('shows whole weeks from Monday, across years and leap days', () => {
    expect(addMonthsTo('2026-12', 1)).toBe('2027-01')
    expect(addMonthsTo('2026-01', -1)).toBe('2025-12')
    const feb = gridOf('2028-02')
    expect(feb.length % 7).toBe(0)
    expect(feb[0]).toBe('2028-01-31')
    expect(feb).toContain('2028-02-29')
    expect(new Set(feb).size).toBe(feb.length)
  })
  it('lets a free day be picked, opens a day already set, and refuses the others', async () => {
    const pick = vi.fn()
    render(<Calendar month="2027-03" onMonth={() => {}} marked={new Set(['2027-03-05'])} canPick={(d) => d >= '2027-03-10'} onPick={pick} />)
    expect(screen.getByRole('button', { name: /^2 mars/ })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: /^5 mars.*date fixée/ }))
    await userEvent.click(screen.getByRole('button', { name: /^12 mars/ }))
    expect(pick.mock.calls).toEqual([['2027-03-05'], ['2027-03-12']])
  })
})
