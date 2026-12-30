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
  it('says the interest is paid once at pickup, never monthly, with the example from the server', () => {
    render(<LoanRule rule={{ rateBps: 250, interestRule: 'UPFRONT', example: { currency: 'USD', amount: '1000.00', interest: '25.00', group: '20.00', company: '5.00', toRepay: '1000.00' } }} />)
    const text = plain(document.body.textContent)
    expect(text).toContain('L’intérêt est de 2,5 % du montant. Vous le payez une seule fois')
    expect(text).toContain('Rien ne s’ajoute chaque mois')
    expect(text).toContain('vous payez 25,00 $ au retrait, vous recevez 1 000,00 $, puis vous remboursez 1 000,00 $')
    expect(text).not.toContain('par mois')
  })
})
