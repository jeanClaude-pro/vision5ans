import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MoneyFlow } from '../src/components/MoneyFlow'
import * as api from '../src/lib/api'
import { ApiError, closeSession, openSession, queryClient } from '../src/lib/api'
import { formatMoney, parseAmount } from '../src/lib/format'
import i18n from '../src/lib/i18n'
import type { Me } from '../src/lib/types'
import { useSession } from '../src/stores/session'

const me = (id: string): Me => ({ user: { id, role: 'PARTNER', reference: 'VP-1', fullName: 'Test', phone: null, email: null, language: 'fr', totpEnabled: false }, csrfToken: 'x', organisation: 'Vision' })
const plain = (text: string) => text.replace(/[\u202f\u00a0]/g, ' ')

describe('amounts', () => {
  beforeEach(async () => void (await i18n.changeLanguage('fr')))
  it('are formatted exactly, even beyond what a number can hold', async () => {
    expect(plain(formatMoney('90071992547409.93', 'USD'))).toBe('90 071 992 547 409,93 $')
    expect(plain(formatMoney('1250000', 'CDF'))).toBe('1 250 000 FC')
    await i18n.changeLanguage('en')
    expect(formatMoney('1250.5', 'USD')).toBe('$1,250.5')
  })
  it('accept what people type and refuse what is ambiguous', () => {
    expect(parseAmount('1 250,50', 'USD')).toBe('1250.50')
    expect(parseAmount('10.5', 'CDF')).toBeNull()
    for (const bad of ['', '0', '0,00', '-5', '1,234', '1.2.3', '1e5']) expect(parseAmount(bad, 'USD')).toBeNull()
  })
})

describe('a money operation', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    await i18n.changeLanguage('fr')
  })
  const flow = () => render(<MoneyFlow title="Test" amount="100.00" currency="USD" rows={[]} confirm="Confirmer" done="Opération confirmée" url="/x" body={{}} onClose={() => {}} />)
  const press = () => userEvent.click(screen.getByRole('button', { name: 'Confirmer' }))

  it('is not shown as successful before the server answers', async () => {
    let answer!: (v: unknown) => void
    vi.spyOn(api, 'send').mockReturnValue(new Promise((r) => (answer = r)))
    flow()
    await press()
    expect(screen.queryByText('Opération confirmée')).toBeNull()
    await act(async () => answer({ reference: 'CT-1', amount: '99.00' }))
    expect(screen.getByText('Opération confirmée')).toBeVisible()
    expect(plain(document.body.textContent!)).toContain('99,00 $') // the server's amount, not the local one
  })
  it('keeps the same key when tried again after a refusal', async () => {
    const send = vi.spyOn(api, 'send').mockRejectedValue(new ApiError('INSUFFICIENT_FUNDS'))
    flow()
    await press()
    expect(screen.getByText('Opération non enregistrée')).toBeVisible()
    await press()
    expect(send.mock.calls[0]![3]).toBe(send.mock.calls[1]![3])
  })
})

describe('signing out', () => {
  it('removes every private answer from memory', () => {
    openSession(me('a'))
    queryClient.setQueryData(['a', '/partner/dashboard', {}], { savings: '100' })
    closeSession(false)
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
    expect(useSession.getState().me).toBeNull()
  })
  it('also when another account signs in', () => {
    openSession(me('a'))
    queryClient.setQueryData(['a', '/partner/dashboard', {}], { savings: '100' })
    openSession(me('b'))
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
  })
})
