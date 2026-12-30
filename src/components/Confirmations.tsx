import { useQuery } from '@tanstack/react-query'
import { CircleAlert, Clock, ShieldCheck } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, get, queryClient, refreshMoney, send, useApi } from '../lib/api'
import { formatMoney } from '../lib/format'
import type { Challenge, Currency, Method, Money } from '../lib/types'
import { useOnline } from '../lib/useOnline'
import { useMe } from '../stores/session'
import { CodeScanner } from './Scanner'
import { MoneyFlow } from './MoneyFlow'
import { Button, Card, ErrorNote, PasswordInput, Rows, Section, Segmented, Sheet } from './ui'

/**
 * In-person operations confirmed by both people. Staff show a short-lived code; the account holder
 * scans it on their own phone and approves with their own password; staff then confirm the money changed
 * hands. Or the holder scans a staff card and approves first. The server freezes every figure, so both
 * screens show the same operation, and runs it once.
 */

export interface ChallengeBody {
  kind: Challenge['kind']; currency: Currency; amount?: Money; loanId?: string; method: Method; externalRef?: string; interestMethod?: Method; interestRef?: string
}

const FINAL = ['DONE', 'REFUSED', 'CANCELLED', 'FAILED', 'EXPIRED'] as const
const isFinal = (c: Challenge) => (FINAL as readonly string[]).includes(c.status)

/** The same lines on both screens. */
export function ChallengeRows({ c, className }: { c: Challenge; className?: string }) {
  const { t } = useTranslation()
  return (
    <Rows className={className} rows={[
      [t('operation.amount'), <b key="a" className="money">{formatMoney(c.amount, c.currency)}</b>],
      [t('ops.type'), t(`operation.${c.kind}`)],
      c.interest ? [t('payout.interestToPay'), <b key="i" className="money">{formatMoney(c.interest.amount, c.currency)} <span className="font-normal text-muted">({t(`method.${c.interest.method}`)})</span></b>] : null,
      [t('operation.partner'), `${c.partner.fullName}, ${c.partner.reference}`],
      [t('confirm.with'), `${c.staff.fullName}, ${c.staff.reference}`],
      c.loan?.reference ? [t('loan.title'), c.loan.reference] : null,
      [t('method.label'), t(`method.${c.method}`)],
      c.externalRef ? [t('operation.externalRef'), c.externalRef] : null,
      [t('confirm.code'), <b key="c" className="font-mono tracking-widest">{c.code}</b>],
    ]} />
  )
}

function Ended({ c, title, onClose }: { c: Challenge; title: string; onClose: () => void }) {
  const { t } = useTranslation()
  const text = c.status === 'REFUSED' ? t('confirm.refused', { name: c.partner.fullName }) : c.status === 'EXPIRED' ? t('confirm.expired') : c.status === 'CANCELLED' ? t('confirm.cancelled') : t('confirm.failed')
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="py-4 text-center" role="status">
        <CircleAlert className="mx-auto size-10 text-notice" aria-hidden />
        <p className="mt-3 text-lg font-semibold">{text}</p>
        {c.failure && <p className="mt-1 text-sm text-muted">{t(`error.${c.failure}` as 'error.unknown')}</p>}
      </div>
      <Button className="w-full" onClick={onClose}>{t('pay.finish')}</Button>
    </Sheet>
  )
}

/**
 * Follows a challenge while the other person acts: staff until the holder decides (`approval`), the
 * holder until staff finish (`end`).
 */
function useChallenge(url: string | null, initial: Challenge | null, until: 'approval' | 'end') {
  const { user } = useMe()
  return useQuery<Challenge>({
    queryKey: [user.id, 'challenge', url],
    queryFn: () => get<Challenge>(url!),
    enabled: Boolean(url),
    initialData: initial ?? undefined,
    refetchInterval: (q) => (q.state.data && (isFinal(q.state.data) || (until === 'approval' && q.state.data.status !== 'PENDING')) ? false : 2000),
    gcTime: 0,
  })
}

// ───────────── Staff

/**
 * Staff side: start (or reopen) a challenge, show its code, wait for the holder, then confirm the money.
 * `summary` is shown before the code exists, so staff can check what they typed.
 */
export function StaffChallenge({ partnerId, body, existing, summary, onBack, onClose }: {
  partnerId?: string; body?: ChallengeBody; existing?: Challenge; summary?: { name: string; rows: ([string, string] | null | false)[]; amount?: Money; currency: Currency }
  onBack?: () => void; onClose: () => void
}) {
  const { t } = useTranslation()
  const online = useOnline()
  const [created, setCreated] = useState<Challenge | null>(existing ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const live = useChallenge(created ? `/collect/challenges/${created.id}` : null, created, 'approval')
  const c = live.data ? { ...live.data, token: created?.token } : created
  const title = t('confirm.title')
  const finish = () => {
    void refreshMoney()
    void queryClient.invalidateQueries({ predicate: (q) => q.queryKey[1] === '/collect/challenges' })
    onClose()
  }

  if (!c) {
    const create = async () => {
      setBusy(true)
      setError(null)
      try {
        setCreated(await send<Challenge>('post', '/collect/challenges', { partnerId, ...body }))
      } catch (cause) {
        setError(cause)
      } finally {
        setBusy(false)
      }
    }
    return (
      <Sheet title={title} onClose={onClose} locked={busy}>
        <p className="text-sm text-muted">{t('confirm.review', { name: summary?.name })}</p>
        {summary?.amount && <p className="money mt-1 text-4xl font-bold tracking-tight">{formatMoney(summary.amount, summary.currency)}</p>}
        <Rows className="mt-3" rows={summary?.rows ?? []} />
        {error ? <div className="mt-3"><ErrorNote error={error} /></div> : null}
        <div className="mt-5 flex gap-3">
          {onBack && <Button variant="secondary" disabled={busy} onClick={onBack}>{t('common.back')}</Button>}
          <Button className="flex-1" icon={ShieldCheck} busy={busy} disabled={!online} onClick={() => void create()}>{t('confirm.show')}</Button>
        </div>
      </Sheet>
    )
  }
  if (isFinal(c) && c.status !== 'DONE') return <Ended c={c} title={title} onClose={finish} />
  if (c.status === 'APPROVED' || c.status === 'EXECUTING' || c.status === 'DONE') {
    // The operation is posted from the frozen fields, under a key the server derives from the challenge.
    return (
      <MoneyFlow title={title} amount={c.amount} currency={c.currency} rows={[]} confirm={t(c.kind === 'DISBURSEMENT' ? 'confirm.handedOver' : 'confirm.received')}
        done={t('pay.done')} url={`/collect/challenges/${c.id}/execute`} body={{}} idemKey={`challenge-${c.id}`} onClose={onClose} onFinished={finish}
        note={t('confirm.approvedStaff', { name: c.partner.fullName })}>
        <ChallengeRows c={c} className="mt-2" />
      </MoneyFlow>
    )
  }
  const cancel = async () => {
    setBusy(true)
    try {
      await send('post', `/collect/challenges/${c.id}/cancel`)
    } catch {
      // Already approved or ended: the next refresh shows what happened.
    } finally {
      setBusy(false)
      void live.refetch()
    }
  }
  return (
    <Sheet title={title} onClose={onClose}>
      {c.token
        ? <>
          <p className="text-[0.9375rem] text-muted">{t('confirm.showHint', { name: c.partner.fullName })}</p>
          <div className="mx-auto my-5 w-fit rounded-3xl bg-white p-4 shadow-card"><QRCodeSVG value={c.token} size={220} level="M" fgColor="#064E3B" title={t('confirm.code')} /></div>
        </>
        : null}
      <p className="text-center text-sm text-muted">{t('confirm.compare')}</p>
      <ChallengeRows c={c} className="mt-3" />
      <p role="status" className="mt-4 flex items-center gap-2 rounded-2xl bg-notice-tint px-4 py-3 text-sm font-medium text-notice"><Clock className="size-4 shrink-0 animate-pulse" aria-hidden />{t('confirm.waiting', { name: c.partner.fullName })}</p>
      <Button variant="secondary" className="mt-4 w-full" busy={busy} onClick={() => void cancel()}>{t('confirm.cancel')}</Button>
    </Sheet>
  )
}

/** Staff home: operations waiting for this staff member (holder-started ones arrive already approved). */
export function StaffConfirmations() {
  const { t } = useTranslation()
  const query = useApi<{ items: Challenge[] }>('/collect/challenges')
  const [open, setOpen] = useState<Challenge | null>(null)
  const items = query.data?.items ?? []
  if (!items.length) return null
  return (
    <Section title={t('confirm.staffList')}>
      <ul className="space-y-2">
        {items.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => setOpen(c)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left hover:bg-sunken">
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{c.partner.fullName}</span><span className="block text-sm text-muted">{t(`operation.${c.kind}`)} · <span className="font-mono">{c.code}</span></span></span>
              <span className="money font-semibold">{formatMoney(c.amount, c.currency)}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && <StaffChallenge existing={open} onClose={() => { setOpen(null); void query.refetch() }} />}
    </Section>
  )
}

// ───────────── Account holder

/** The holder approves (or refuses) with their own password, on their own device. */
export function ApproveChallenge({ challenge, token, onClose }: { challenge: Challenge; token?: string; onClose: () => void }) {
  const { t } = useTranslation()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [done, setDone] = useState<'approved' | 'refused' | null>(null)
  const title = t('confirm.holderTitle')
  const act = async (what: 'approve' | 'refuse') => {
    setBusy(true)
    setError(null)
    try {
      if (what === 'approve') await send('post', '/partner/challenges/approve', { ...(token ? { token } : { id: challenge.id }), password })
      else await send('post', `/partner/challenges/${challenge.id}/refuse`)
      setDone(what === 'approve' ? 'approved' : 'refused')
      void queryClient.invalidateQueries({ predicate: (q) => q.queryKey[1] === '/partner/challenges' })
    } catch (cause) {
      setError(cause)
      setPassword('')
    } finally {
      setBusy(false)
    }
  }
  if (done) {
    return (
      <Sheet title={title} onClose={onClose}>
        <p role="status" className="py-4 text-center text-lg font-semibold">{done === 'approved' ? t('confirm.approved', { name: challenge.staff.fullName }) : t('confirm.cancelled')}</p>
        <Button className="w-full" onClick={onClose}>{t('pay.finish')}</Button>
      </Sheet>
    )
  }
  return (
    <Sheet title={title} onClose={onClose} locked={busy}>
      <p className="money text-4xl font-bold tracking-tight">{formatMoney(challenge.amount, challenge.currency)}</p>
      <ChallengeRows c={challenge} className="mt-2" />
      <p className="mt-3 rounded-2xl bg-sunken px-4 py-3 text-sm">{t('confirm.holderHint', { name: challenge.staff.fullName })}</p>
      <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); void act('approve') }}>
        <PasswordInput label={t('auth.password')} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error ? <ErrorNote error={error} /> : null}
        <div className="flex gap-3">
          <Button type="button" variant="secondary" disabled={busy} onClick={() => void act('refuse')}>{t('confirm.refuse')}</Button>
          <Button type="submit" className="flex-1" busy={busy} disabled={!password}>{t('confirm.approve')}</Button>
        </div>
      </form>
    </Sheet>
  )
}

/** Without a camera: what is waiting for the holder's approval, on their own signed-in device. */
export function PendingConfirmations() {
  const { t } = useTranslation()
  const { user } = useMe()
  const query = useQuery<{ items: Challenge[] }>({ queryKey: [user.id, '/partner/challenges'], queryFn: () => get('/partner/challenges'), refetchInterval: 10_000 })
  const [open, setOpen] = useState<Challenge | null>(null)
  const items = query.data?.items ?? []
  if (!items.length) return null
  return (
    <Section title={t('confirm.pending')}>
      <ul className="space-y-2">
        {items.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => setOpen(c)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-notice-tint px-4 py-3 text-left text-notice">
              <ShieldCheck className="size-5 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{t(`operation.${c.kind}`)} · {c.staff.fullName}</span><span className="block font-mono text-sm">{c.code}</span></span>
              <span className="money font-semibold">{formatMoney(c.amount, c.currency)}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && <ApproveChallenge challenge={open} onClose={() => { setOpen(null); void query.refetch() }} />}
    </Section>
  )
}

/** Scenario B, after the holder filled the form: password, then wait for staff to confirm. */
export function HolderStart({ staffCode, staffName, body, summary, onBack, onClose }: {
  staffCode: string; staffName: string; body: ChallengeBody; summary: { rows: ([string, string] | null | false)[]; amount: Money; currency: Currency }
  onBack: () => void; onClose: () => void
}) {
  const { t } = useTranslation()
  const online = useOnline()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [started, setStarted] = useState<Challenge | null>(null)
  const live = useChallenge(started ? `/partner/challenges/${started.id}` : null, started, 'end')
  const c = live.data ?? started
  const title = t('confirm.withStaff', { name: staffName })

  if (c) {
    if (c.status === 'DONE') {
      return (
        <Sheet title={title} onClose={() => { void refreshMoney(); onClose() }}>
          <p role="status" className="py-4 text-center text-lg font-semibold">{t('confirm.doneHolder', { name: c.staff.fullName })}</p>
          <ChallengeRows c={c} />
          <Button className="mt-4 w-full" onClick={() => { void refreshMoney(); onClose() }}>{t('pay.finish')}</Button>
        </Sheet>
      )
    }
    if (isFinal(c)) return <Ended c={c} title={title} onClose={onClose} />
    return (
      <Sheet title={title} onClose={onClose}>
        <ChallengeRows c={c} />
        <p role="status" className="mt-4 flex items-center gap-2 rounded-2xl bg-notice-tint px-4 py-3 text-sm font-medium text-notice"><Clock className="size-4 shrink-0 animate-pulse" aria-hidden />{t('confirm.waitStaff', { name: c.staff.fullName })}</p>
        <Button variant="secondary" className="mt-4 w-full" onClick={() => void send('post', `/partner/challenges/${c.id}/refuse`).catch(() => undefined).finally(() => void live.refetch())}>{t('confirm.cancel')}</Button>
      </Sheet>
    )
  }
  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      setStarted(await send<Challenge>('post', '/partner/challenges', { staffCode, ...body, password }))
    } catch (cause) {
      setError(cause)
      setPassword('')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet title={title} onClose={onClose} locked={busy}>
      <p className="money text-4xl font-bold tracking-tight">{formatMoney(summary.amount, summary.currency)}</p>
      <Rows className="mt-2" rows={summary.rows} />
      <p className="mt-3 rounded-2xl bg-sunken px-4 py-3 text-sm">{t('confirm.startHint', { name: staffName })}</p>
      <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <PasswordInput label={t('auth.password')} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error ? <ErrorNote error={error} /> : null}
        <div className="flex gap-3">
          <Button type="button" variant="secondary" disabled={busy} onClick={onBack}>{t('common.back')}</Button>
          <Button type="submit" className="flex-1" busy={busy} disabled={!password || !online}>{t('confirm.approve')}</Button>
        </div>
      </form>
    </Sheet>
  )
}

/**
 * The holder's scanner: a code on staff's screen opens the approval; a staff card starts an operation
 * with that person (`onStaff` shows the form). Anything else is refused by the server.
 */
export function HolderScan({ onStaff, onClose }: { onStaff: (staff: { code: string; fullName: string; reference: string }) => void; onClose: () => void }) {
  const { t } = useTranslation()
  const [found, setFound] = useState<{ challenge: Challenge; token?: string } | null>(null)
  if (found) return <ApproveChallenge challenge={found.challenge} {...(found.token ? { token: found.token } : {})} onClose={onClose} />
  return (
    <CodeScanner
      title={t('confirm.scanTitle')} hint={t('confirm.scanHint')} manualLabel={t('confirm.manual')} placeholder="VS-0002" unknownText={t('confirm.staffOnly')}
      onClose={onClose}
      onCode={async (code) => {
        const answer = await send<{ challenge?: Challenge; staff?: { fullName: string; reference: string } }>('post', '/partner/challenges/inspect', { code })
        if (answer.challenge) setFound({ challenge: answer.challenge, ...(code.startsWith('vision:c:') ? { token: code } : {}) })
        else if (answer.staff) onStaff({ code, ...answer.staff })
        else throw new ApiError('NOT_FOUND')
      }}
    />
  )
}

/** What the holder wants to do with the staff member they scanned. */
export function ChooseWithStaff({ name, canRepay, onChoose, onClose }: { name: string; canRepay: boolean; onChoose: (kind: 'CONTRIBUTION' | 'REPAYMENT') => void; onClose: () => void }) {
  const { t } = useTranslation()
  const [kind, setKind] = useState<'CONTRIBUTION' | 'REPAYMENT'>('CONTRIBUTION')
  return (
    <Sheet title={t('confirm.withStaff', { name })} onClose={onClose}>
      <Card className="mb-5 py-4"><p className="font-semibold">{name}</p></Card>
      <Segmented label={t('ops.type')} value={kind} onChange={setKind} options={[{ value: 'CONTRIBUTION', label: t('confirm.kindCONTRIBUTION') }, ...(canRepay ? [{ value: 'REPAYMENT' as const, label: t('confirm.kindREPAYMENT') }] : [])]} />
      <Button className="mt-5 w-full" onClick={() => onChoose(kind)}>{t('common.continue')}</Button>
    </Sheet>
  )
}
