import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { LoanRule } from '../src/features/partner/LoanRule'
import { WorkspaceBanner } from '../src/layouts/AppLayout'
import i18n from '../src/lib/i18n'

const plain = (text: string | null) => (text ?? '').replace(/[\u202f\u00a0]/g, ' ')

describe('where a staff member is', () => {
  beforeEach(async () => void (await i18n.changeLanguage('fr')))
  it('says so in words in Mon espace, with the way to Gestion', () => {
    render(<MemoryRouter><WorkspaceBanner personal /></MemoryRouter>)
    expect(plain(screen.getByRole('status').textContent)).toContain('Vous êtes dans Mon espace')
    expect(screen.getByRole('link', { name: /Aller à Gestion/ })).toHaveAttribute('href', '/')
  })
  it('says so in words in Gestion, with the way to Mon espace', () => {
    render(<MemoryRouter><WorkspaceBanner personal={false} /></MemoryRouter>)
    expect(plain(screen.getByRole('status').textContent)).toContain('Vous êtes dans Gestion')
    expect(screen.getByRole('link', { name: /Aller à Mon espace/ })).toHaveAttribute('href', '/me')
  })
})

describe('the loan rule', () => {
  beforeEach(async () => void (await i18n.changeLanguage('fr')))
  it('states amount plus the monthly rate, from the day of payout, with the example from the server', () => {
    render(<LoanRule rule={{ rateBps: 250, interestRule: 'FULL_MONTH', example: { currency: 'USD', amount: '1000.00', interest: '25.00', total: '1025.00' } }} />)
    const text = plain(document.body.textContent)
    expect(text).toContain('la somme empruntée plus 2,5 % par mois')
    expect(text).toContain('le premier mois est dû dès ce jour')
    expect(text).toContain('1 025,00 $')
  })
})
