import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminLoan } from '../src/features/admin/Loans'
import { HistoryForm } from '../src/features/history/Form'
import * as api from '../src/lib/api'
import { openSession, queryClient } from '../src/lib/api'
import i18n from '../src/lib/i18n'
import type { Me, Role } from '../src/lib/types'

const LOAN = 'b'.repeat(24)
const MEMBER = 'c'.repeat(24)
const me = (role: Role): Me => ({ user: { id: 'me', role, reference: 'VS-1', fullName: 'Moi', phone: null, email: null, language: 'fr', totpEnabled: false }, csrfToken: 'x', organisation: 'Vision' })
const loan = (over: object = {}) => ({
  id: LOAN, reference: 'LN-1', status: 'APPROVED', stage: 'AWAITING_PAYOUT', currency: 'USD', amount: '1000.00', termMonths: 3, purpose: null, reason: null, overdue: false, origin: 'CURRENT', originalRef: null, missing: [],
  interestRule: 'UPFRONT', rateBps: 250, interestTotal: '25.00', groupInterest: '20.00', companyInterest: '5.00', interestOutstanding: '0.00', interestPaid: '0.00', interestPaidOn: null, principalOutstanding: '1000.00', principalPaid: '0.00', totalDue: '1000.00', paidPercent: 0,
  createdAt: '2026-12-01T10:00:00Z', approvedAt: '2026-12-02T10:00:00Z', approvedBy: null, disbursedOn: null, disbursedBy: null, dueOn: null, closedAt: null, nextDueOn: null,
  partner: { id: MEMBER, fullName: 'Aline', reference: 'VP-1' }, ...over,
})
/** What the server has already answered. Nothing else is fetched. */
function answers(map: Record<string, unknown>) {
  vi.spyOn(api, 'get').mockReturnValue(new Promise(() => {}))
  for (const [url, data] of Object.entries(map)) queryClient.setQueryData(['me', url, {}], data)
}
const show = (path: string, route: string, node: React.ReactNode) =>
  render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={node} /></Routes></MemoryRouter></QueryClientProvider>)

beforeEach(async () => {
  vi.restoreAllMocks()
  window.scrollTo = () => {}
  await i18n.changeLanguage('fr')
})

describe('handing a loan over', () => {
  it('asks for the interest and the identity before anything can be confirmed', async () => {
    openSession(me('ADMIN'))
    answers({ [`/collect/loans/${LOAN}`]: loan() })
    const send = vi.spyOn(api, 'send').mockReturnValue(new Promise(() => {}))
    show(`/loans/${LOAN}`, '/loans/:id', <AdminLoan />)
    await userEvent.click(await screen.findByRole('button', { name: 'Confirmer la remise' }))
    const go = screen.getByRole('button', { name: 'Continuer' })
    expect(go).toBeDisabled()
    await userEvent.click(screen.getByRole('checkbox', { name: /J’ai reçu/ }))
    expect(go).toBeDisabled()
    await userEvent.click(screen.getByRole('checkbox', { name: /J’ai vérifié l’identité/ }))
    await userEvent.click(go)
    await userEvent.click(screen.getAllByRole('button', { name: 'Confirmer la remise' }).at(-1)!)
    // No amount leaves the phone: the server knows the loan and its interest.
    expect(send).toHaveBeenCalledWith('post', `/collect/loans/${LOAN}/disburse`, { method: 'CASH', interestMethod: 'CASH', interestReceived: true, identityChecked: true }, expect.any(String))
  })
  it('gives an admin no way to decide, and a superadmin no way to pay out', async () => {
    openSession(me('ADMIN'))
    answers({ [`/collect/loans/${LOAN}`]: loan({ status: 'SUBMITTED', stage: 'PENDING' }) })
    const first = show(`/loans/${LOAN}`, '/loans/:id', <AdminLoan />)
    expect(await screen.findByText(/En attente de la décision du superadmin/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Accorder le prêt' })).toBeNull()
    first.unmount()
    openSession(me('SUPERADMIN'))
    answers({ [`/admin/loans/${LOAN}`]: loan({ own: false }) })
    show(`/loans/${LOAN}`, '/loans/:id', <AdminLoan />)
    expect(await screen.findByRole('button', { name: 'Retirer l’accord' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirmer la remise' })).toBeNull()
  })
})

describe('entering the past', () => {
  it('leaves out what is unknown instead of sending a zero, and shows the effect first', async () => {
    openSession(me('ADMIN'))
    answers({ '/history/status': { cutoverOn: '2026-07-01', waiting: 0 }, [`/fiche/${MEMBER}`]: { member: { id: MEMBER, fullName: 'Aline', reference: 'VP-1' } } })
    const send = vi.spyOn(api, 'send').mockResolvedValue({ impact: { savingsBefore: null, savingsAfter: null, loanOutstanding: '300.00', interestOutstanding: '0.00', cashChange: '0.00', loanStatus: 'ACTIVE' }, missing: ['RATE', 'INTEREST'], duplicate: false })
    show(`/history/new?member=${MEMBER}`, '/history/new', <HistoryForm />)
    await userEvent.selectOptions(await screen.findByLabelText('Que voulez-vous ajouter ?'), 'LOAN')
    await userEvent.type(screen.getByLabelText('Montant emprunté'), '300')
    await userEvent.type(screen.getByLabelText('Versé le'), '2024-01-10')
    await userEvent.type(screen.getByLabelText('Pourquoi ajoutez-vous ceci ?'), 'Cahier 1')
    await userEvent.click(screen.getByRole('button', { name: 'Vérifier avant d’envoyer' }))
    await waitFor(() => expect(send).toHaveBeenCalledWith('post', '/history/preview', { kind: 'LOAN', memberId: MEMBER, occurredOn: '2024-01-10', amount: '300', reason: 'Cahier 1' }))
    expect(await screen.findByText('Ce que cela changera')).toBeInTheDocument()
    expect(screen.getByText('Inchangée')).toBeInTheDocument()
    expect(document.body.textContent).toContain('taux, intérêt')
  })
})
