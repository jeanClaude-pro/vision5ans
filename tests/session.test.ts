import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, closeSession, get, openSession, refreshSession, startSession } from '../src/lib/api'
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
  it.each([400, 403, 404])('opens the sign-in page on a lasting refusal (%i), asks once, and keeps the session hint', async (status) => {
    localStorage.setItem('vision.session', '1')
    const post = vi.spyOn(axios, 'post').mockRejectedValue(refused(status))
    startSession()
    await settle()
    await settle()
    expect(post).toHaveBeenCalledTimes(1)
    expect(useSession.getState()).toMatchObject({ status: 'signed-out', expired: false })
    expect(localStorage.getItem('vision.session')).toBe('1')
  })
  it('keeps a signed-in person signed in when a renewal is refused for another reason than 401', async () => {
    useSession.setState({ me, status: 'signed-in', expired: false })
    vi.spyOn(axios, 'post').mockRejectedValue(refused(403))
    expect(await refreshSession()).toBe(false)
    expect(useSession.getState()).toMatchObject({ me, status: 'signed-in' })
  })
  it('never starts a second renewal while one is running, and never loops on failure', async () => {
    localStorage.setItem('vision.session', '1')
    let fail: (e: unknown) => void = () => {}
    const post = vi.spyOn(axios, 'post').mockImplementation(() => new Promise((_, reject) => { fail = reject }))
    const all = Promise.all([refreshSession(), refreshSession(), refreshSession()])
    await settle()
    fail(refused(401))
    expect(await all).toEqual([false, false, false])
    expect(post).toHaveBeenCalledTimes(1)
  })
  it.each([408, 429, 500, 502, 503])('treats %i as "not available", asks once, and keeps the session', async (status) => {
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

describe('a request after the access cookie expired', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    useSession.setState({ me, status: 'signed-in', expired: false })
  })
  const unauthenticated = (config: InternalAxiosRequestConfig) =>
    Promise.reject(new AxiosError('x', '401', config, undefined, { status: 401, data: { error: { code: 'UNAUTHENTICATED' } }, statusText: '', headers: {}, config }))

  it('renews once, retries once, and gives up without looping', async () => {
    const adapter = vi.fn(unauthenticated)
    const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: me })
    await expect(get('/partner/dashboard', { adapter })).rejects.toEqual(new ApiError('UNAUTHENTICATED'))
    expect(post).toHaveBeenCalledTimes(1)
    expect(adapter).toHaveBeenCalledTimes(2)
  })
  it('shares one renewal between simultaneous requests', async () => {
    let calls = 0
    const adapter = vi.fn((config: InternalAxiosRequestConfig) => (calls++ < 3 ? unauthenticated(config) : Promise.resolve({ data: 'ok', status: 200, statusText: '', headers: {}, config })))
    const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: me })
    const answers = await Promise.all([1, 2, 3].map(() => get('/x', { adapter })))
    expect(answers).toEqual(['ok', 'ok', 'ok'])
    expect(post).toHaveBeenCalledTimes(1)
  })
  it('signs out when the renewal itself is refused', async () => {
    vi.spyOn(axios, 'post').mockRejectedValue(refused(401))
    await expect(get('/x', { adapter: unauthenticated })).rejects.toBeInstanceOf(ApiError)
    expect(useSession.getState()).toMatchObject({ me: null, status: 'signed-out', expired: true })
  })
})
