import '../src/lib/i18n'
import { act, fireEvent, render, screen } from '@testing-library/react'
import axios from 'axios'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IdleGuard } from '../src/components/IdleGuard'
import { Parts } from '../src/components/Parts'
import { AnnouncementCard } from '../src/features/announcements/AnnouncementCard'
import { presence, touch } from '../src/lib/activity'
import { openSession } from '../src/lib/api'
import { splitInThree } from '../src/lib/format'
import type { Me } from '../src/lib/types'
import { useSession } from '../src/stores/session'

const me: Me = { user: { id: 'a', role: 'PARTNER', reference: 'VP-1', fullName: 'T', phone: null, email: null, language: 'fr', totpEnabled: false }, csrfToken: 'x', organisation: 'V' }
const MINUTE = 60_000

describe('ten minutes without anyone', () => {
  let post: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-02T09:00:00Z') })
    localStorage.clear()
    touch()
    vi.spyOn(axios.Axios.prototype, 'request').mockResolvedValue({ data: null })
    post = vi.spyOn(axios, 'post').mockResolvedValue({ data: null })
    openSession(me)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    useSession.setState({ me: null, status: 'signed-out', expired: false, idle: false })
  })
  const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms))

  it('warns one minute before, then signs out and tells the server', () => {
    render(<IdleGuard />)
    pass(8 * MINUTE)
    expect(screen.queryByText('Êtes-vous encore là ?')).not.toBeInTheDocument()
    pass(MINUTE + 1000)
    expect(screen.getByText('Êtes-vous encore là ?')).toBeInTheDocument()
    pass(MINUTE)
    expect(useSession.getState()).toMatchObject({ me: null, status: 'signed-out', idle: true })
    expect(post).toHaveBeenCalledWith(expect.stringContaining('/auth/logout'), undefined, expect.objectContaining({ headers: { 'x-csrf-token': 'x' } }))
  })
  it('starts again at any touch, or at the button', () => {
    render(<IdleGuard />)
    pass(9 * MINUTE)
    fireEvent.keyDown(window)
    pass(9 * MINUTE + 1000)
    fireEvent.click(screen.getByRole('button', { name: 'Rester connecté' }))
    expect(screen.queryByText('Êtes-vous encore là ?')).not.toBeInTheDocument()
    pass(5 * MINUTE)
    expect(useSession.getState().status).toBe('signed-in')
  })
  it('does not take the first touch of a phone left for hours for activity', () => {
    render(<IdleGuard />)
    // The phone slept: no timer ran meanwhile.
    vi.setSystemTime(new Date('2027-01-02T12:00:00Z'))
    act(() => void fireEvent.pointerDown(window))
    expect(useSession.getState()).toMatchObject({ me: null, idle: true })
  })
  it('follows what happens in another tab', () => {
    render(<IdleGuard />)
    pass(8 * MINUTE)
    localStorage.setItem('vision.active', String(Date.now()))
    pass(5 * MINUTE)
    expect(useSession.getState().status).toBe('signed-in')
  })
  it('marks only the requests made while someone is there', () => {
    expect(presence()).toEqual({ 'x-user-active': '1' })
    vi.advanceTimersByTime(2 * MINUTE)
    expect(presence()).toEqual({})
  })
})

describe('three parts', () => {
  it('add up to the cent, as on the server', () => {
    expect(splitInThree('1000.00')).toEqual(['333.33', '333.33', '333.34'])
    expect(splitInThree('100')).toEqual(['33.33', '33.33', '33.34'])
    expect(splitInThree('0.05')).toEqual(['0.01', '0.01', '0.03'])
    expect(splitInThree('900.5')).toEqual(['300.16', '300.16', '300.18'])
  })
  it('say what is paid, what is left and what is late', () => {
    const part = { dateId: 'x', amount: '100.00' }
    render(<Parts currency="USD" parts={[{ ...part, number: 1, dueOn: '2026-12-01', paid: '100.00', left: '0.00', status: 'PAID' }, { ...part, number: 2, dueOn: '2026-12-20', paid: '40.00', left: '60.00', status: 'OVERDUE' }, { ...part, number: 3, dueOn: '2027-06-01', paid: '0.00', left: '100.00', status: 'UPCOMING' }]} />)
    expect(screen.getByText('Payé')).toBeInTheDocument()
    expect(screen.getByText(/Reste 60,00/)).toBeInTheDocument()
    expect(screen.getByText('À venir')).toBeInTheDocument()
  })
})

describe('an announcement', () => {
  const base = { title: null, message: null, received: null, date: { day: '2027-02-01', daysLeft: 30, cancelled: false } }
  it('shows the names to everyone, and an amount only to the person it concerns', () => {
    const { rerender } = render(<MemoryRouter><AnnouncementCard item={{ ...base, kind: 'RECEIVERS', receivers: { names: ['Aline', 'Patrick'], total: null, mine: null } }} /></MemoryRouter>)
    expect(screen.getByText('Patrick')).toBeInTheDocument()
    expect(document.body.textContent).not.toContain('$')
    rerender(<MemoryRouter><AnnouncementCard item={{ ...base, kind: 'RECEIVERS', receivers: { names: ['Aline', 'Patrick'], total: null, mine: '300.00' } }} /></MemoryRouter>)
    expect(screen.getByText(/Vous êtes sur la liste/)).toHaveTextContent('300,00')
  })
})
