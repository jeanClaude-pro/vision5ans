import axios, { AxiosError } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { closeSession, openSession, refreshSession, startSession } from '../src/lib/api'
import type { Me } from '../src/lib/types'
import { useSession } from '../src/stores/session'

const me: Me = { user: { id: 'a', role: 'PARTNER', reference: 'VP-1', fullName: 'T', phone: null, email: null, language: 'fr', totpEnabled: false }, csrfToken: 'x', organisation: 'V' }
const refused = (status: number) => new AxiosError('x', undefined, undefined, undefined, { status, data: '', statusText: '', headers: {}, config: {} as never })
const settle = () => new Promise((r) => setTimeout(r, 0))

describe('opening the app', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    useSession.setState({ me: null, status: 'starting', expired: false })
  })
  it('goes straight to sign-in on a first visit, without asking the server', () => {
    const post = vi.spyOn(axios, 'post')
    startSession()
    expect(useSession.getState().status).toBe('signed-out')
    expect(post).not.toHaveBeenCalled()
  })
  it('restores a session with one request, however many ask', async () => {
    localStorage.setItem('vision.session', '1')
    const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: me })
    startSession()
    startSession()
    await refreshSession()
    expect(post).toHaveBeenCalledTimes(1)
    expect(useSession.getState()).toMatchObject({ status: 'signed-in', me })
  })
  it('says the session expired only when the server says so', async () => {
    localStorage.setItem('vision.session', '1')
    vi.spyOn(axios, 'post').mockRejectedValue(refused(401))
    startSession()
    await settle()
    await settle()
    expect(useSession.getState()).toMatchObject({ status: 'signed-out', expired: true })
    expect(localStorage.getItem('vision.session')).toBeNull()
  })
  it.each([400, 403, 404, 429, 500, 502, 503])('treats %i as "not available", asks once, and keeps the session', async (status) => {
    localStorage.setItem('vision.session', '1')
    const post = vi.spyOn(axios, 'post').mockRejectedValue(refused(status))
    startSession()
    await settle()
    await settle()
    expect(post).toHaveBeenCalledTimes(1)
    expect(useSession.getState().status).toBe('unavailable')
    expect(localStorage.getItem('vision.session')).toBe('1')
  })
  it('does not take a web page for a session', async () => {
    localStorage.setItem('vision.session', '1')
    vi.spyOn(axios, 'post').mockResolvedValue({ data: '<!doctype html>' })
    await refreshSession()
    expect(useSession.getState().status).toBe('unavailable')
  })
  it('forgets everything at sign-out', () => {
    openSession(me)
    closeSession(false)
    expect(useSession.getState()).toMatchObject({ me: null, status: 'signed-out', expired: false })
    expect(localStorage.getItem('vision.session')).toBeNull()
  })
})
