import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApproveChallenge, StaffChallenge } from '../src/components/Confirmations'
import * as api from '../src/lib/api'
import { ApiError, openSession, queryClient } from '../src/lib/api'
import i18n from '../src/lib/i18n'
import type { Challenge, Me } from '../src/lib/types'

const me: Me = { user: { id: 'staff', role: 'ADMIN', reference: 'VS-1', fullName: 'Admin', phone: null, email: null, language: 'fr', totpEnabled: false }, csrfToken: 'x', organisation: 'Vision' }
const challenge = (over: Partial<Challenge> = {}): Challenge => ({
  id: 'a'.repeat(24), code: 'AAAAAA', kind: 'CONTRIBUTION', status: 'PENDING', startedBy: 'STAFF', currency: 'USD', amount: '25.50', method: 'CASH', externalRef: null, loan: null, interest: null,
  partner: { id: 'p', fullName: 'Aline', reference: 'VP-1' }, staff: { id: 'staff', fullName: 'Admin', reference: 'VS-1' },
  expiresAt: new Date(Date.now() + 60_000).toISOString(), approvedAt: null, operationId: null, failure: null, ...over,
})
const wrap = (node: ReactNode) => render(<QueryClientProvider client={queryClient}>{node}</QueryClientProvider>)

describe('confirmation on the holder\'s phone', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    await i18n.changeLanguage('fr')
    openSession(me)
  })
  it('shows the holder the exact figures and sends the scanned code with the password typed again', async () => {
    const send = vi.spyOn(api, 'send').mockResolvedValue(challenge({ status: 'APPROVED' }))
    wrap(<ApproveChallenge challenge={challenge()} token={'vision:c:' + 'a'.repeat(24) + '.secret'} onClose={() => {}} />)
    expect(document.body.textContent).toContain('AAAAAA')
    expect(screen.getByRole('button', { name: 'Approuver' })).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'my password')
    await userEvent.click(screen.getByRole('button', { name: 'Approuver' }))
    expect(send).toHaveBeenCalledWith('post', '/partner/challenges/approve', { token: 'vision:c:' + 'a'.repeat(24) + '.secret', password: 'my password' })
    expect(screen.getByRole('status')).toHaveTextContent('Approuvé')
  })
  it('clears the password after a refusal and says why', async () => {
    vi.spyOn(api, 'send').mockRejectedValue(new ApiError('WRONG_PASSWORD'))
    wrap(<ApproveChallenge challenge={challenge()} onClose={() => {}} />)
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'Approuver' }))
    expect(screen.getByLabelText('Mot de passe')).toHaveValue('')
    expect(document.body.textContent).toContain('Mot de passe incorrect')
  })
  it('lets staff finish only once approved, with the key fixed by the challenge and no figures sent', async () => {
    const approved = challenge({ status: 'APPROVED' })
    vi.spyOn(api, 'get').mockResolvedValue(approved)
    let answer!: (v: unknown) => void
    const send = vi.spyOn(api, 'send').mockReturnValue(new Promise((r) => (answer = r)))
    wrap(<StaffChallenge existing={approved} onClose={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: 'Argent reçu' }))
    expect(send).toHaveBeenCalledWith('post', `/collect/challenges/${approved.id}/execute`, {}, `challenge-${approved.id}`)
    await act(async () => answer({ id: 'op', reference: 'CT-1', amount: '25.50', recordedBy: null }))
    expect(screen.getByText('Opération confirmée')).toBeVisible()
  })
  it('shows the code to scan while the holder has not approved, and no way to finish', async () => {
    const pending = challenge({ token: 'vision:c:' + 'a'.repeat(24) + '.secret' })
    vi.spyOn(api, 'get').mockResolvedValue({ ...pending, token: undefined })
    wrap(<StaffChallenge existing={pending} onClose={() => {}} />)
    expect(screen.getByTitle('Code')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Argent reçu' })).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('Aline')
  })
})
