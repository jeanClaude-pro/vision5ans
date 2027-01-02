import { Check, CircleAlert } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Button, Card, ErrorNote, Input, Loaded, PageTitle, Rows, Section } from '../../components/ui'
import { ApiError, send, useApi } from '../../lib/api'
import { cx } from '../../lib/cx'
import { errorText } from '../../lib/errors'
import { formatDay, formatMoney, parseAmount, splitInThree } from '../../lib/format'
import type { DebtsPicture, DebtsPreview, HistoryStatus } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { NEEDED, proposed, useCalendarDates } from '../agenda/calendarDates'
import { ThreeDates } from '../agenda/ThreeDates'

/** "These people still owe this much": chosen and filled in on one screen, then sent for approval. */
export function HistoryDebts() {
  const { t } = useTranslation()
  const status = useApi<HistoryStatus>('/history/status')
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={t('debts.title')} back="/history" />
      <Loaded query={status}>{(s) => (s.cutoverOn ? <Editor /> : <ErrorNote error={new ApiError('CUTOVER_MISSING')} />)}</Loaded>
    </div>
  )
}

function Editor() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const picture = useApi<DebtsPicture>('/history/debts')
  const calendar = useCalendarDates()
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [dates, setDates] = useState<string[] | null>(null)
  const [search, setSearch] = useState('')
  const [evidence, setEvidence] = useState('')
  const [reason, setReason] = useState(t('debts.defaultReason'))
  const [review, setReview] = useState<{ body: object; result: DebtsPreview } | null>(null)
  const [checking, setChecking] = useState(false)
  const [problem, setProblem] = useState<unknown>(null)
  const { run, busy, error, clear } = useAction()
  const chosenDates = dates ?? proposed(calendar.data?.items)
  const days = (calendar.data?.items ?? []).filter((d) => chosenDates.includes(d.id)).map((d) => d.day)
  const members = picture.data?.members ?? []
  const lines = members.filter((m) => amounts[m.id] !== undefined).map((m) => ({ ...m, value: parseAmount(amounts[m.id]!, 'USD') }))
  const ready = lines.length > 0 && lines.every((l) => l.value) && days.length === NEEDED && reason.trim().length >= 3
  const visible = members.filter((m) => `${m.fullName} ${m.reference}`.toLowerCase().includes(search.trim().toLowerCase()))
  const toggle = (id: string) => {
    const next = { ...amounts }
    if (next[id] === undefined) next[id] = ''
    else delete next[id]
    setAmounts(next)
  }
  const check = async () => {
    const body = { members: lines.map((l) => ({ memberId: l.id, amount: l.value })), dates: chosenDates, reason: reason.trim(), ...(evidence.trim() ? { evidence: evidence.trim() } : {}) }
    setChecking(true)
    setProblem(null)
    try {
      setReview({ body, result: await send<DebtsPreview>('post', '/history/debts/preview', body) })
      window.scrollTo({ top: 0 })
    } catch (cause) {
      setProblem(cause)
    } finally {
      setChecking(false)
    }
  }
  const save = async () => {
    const ok = await run<{ id: string }>('post', '/history/debts', review!.body, t('history.submitted'))
    if (ok) void navigate(`/history/import/${ok.result.id}`, { replace: true })
  }

  if (review) {
    const r = review.result
    return (
      <div className="space-y-5">
        <Card>
          <p className="text-sm text-muted">{t('debts.total')}</p>
          <p className="money mt-1 text-4xl font-bold tracking-tight">{formatMoney(r.total, 'USD')}</p>
          <Rows className="mt-3" rows={[[t('months.members'), r.members], [t('parts.dates'), <span key="d">{days.map((d) => <span key={d} className="block">{formatDay(d)}</span>)}</span>]]} />
        </Card>
        <Card>
          <h2 className="font-semibold">{t('months.detail')}</h2>
          <ul className="mt-2 divide-y divide-line">{lines.map((l) => <li key={l.id} className="flex items-baseline justify-between gap-4 py-3"><span className="min-w-0"><span className="block font-medium">{l.fullName}</span><span className="money block text-[0.8125rem] text-muted">{splitInThree(l.value!).map((p) => formatMoney(p, 'USD')).join(' + ')}</span></span><span className="money shrink-0 font-semibold">{formatMoney(l.value!, 'USD')}</span></li>)}</ul>
        </Card>
        {r.errorCount > 0 && (
          <div className="rounded-2xl bg-danger-tint px-4 py-3 text-sm text-danger" role="alert">
            <p className="flex items-center gap-2 font-semibold"><CircleAlert className="size-4 shrink-0" aria-hidden />{t('months.problems')}</p>
            <ul className="mt-2 space-y-1.5">{r.errors.map((e) => <li key={e.memberId}><b>{members.find((m) => m.id === e.memberId)?.fullName}</b> : {errorText(new ApiError(e.code, e.details))}</li>)}</ul>
          </div>
        )}
        <p className="rounded-2xl bg-sunken px-4 py-3 text-sm text-muted">{t('debts.note')}</p>
        {error ? <ErrorNote error={error} /> : null}
        <div className="flex gap-3">
          <Button variant="secondary" disabled={busy} onClick={() => { setReview(null); clear() }}>{t('common.back')}</Button>
          <Button className="flex-1" busy={busy} disabled={r.errorCount > 0} onClick={() => void save()}>{t('history.submit')}</Button>
        </div>
      </div>
    )
  }
  return (
    <form className="space-y-8" onSubmit={(e) => { e.preventDefault(); void check() }}>
      <p className="-mt-3 text-[0.9375rem] text-muted">{t('debts.intro')}</p>
      <Section title={`1. ${t('debts.who')}`} hint={t('debts.whoHint')}>
        <Loaded query={picture}>
          {() => (
            <>
              <div className="mb-3"><Input label={t('common.search')} type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
              <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
                {visible.map((m) => {
                  const on = amounts[m.id] !== undefined
                  const blocked = m.known !== null || m.pending
                  return (
                    <li key={m.id} className={cx('px-4 py-3', on && 'bg-tint/40')}>
                      <label className={cx('flex min-h-10 items-center gap-3', blocked ? 'text-muted' : 'cursor-pointer')}>
                        {blocked ? <Check className="size-5 shrink-0" aria-hidden /> : <input type="checkbox" className="size-5 shrink-0 accent-brand" checked={on} onChange={() => toggle(m.id)} />}
                        <span className="min-w-0 flex-1"><span className="block truncate font-medium">{m.fullName}</span><span className="block text-[0.8125rem] text-muted">{m.reference}</span></span>
                        {blocked && <span className="shrink-0 text-right text-[0.8125rem]">{m.known ? t('debts.known', { amount: formatMoney(m.known, 'USD') }) : t('debts.pending')}</span>}
                      </label>
                      {on && <div className="mt-2 max-w-56 pb-2 pl-8"><Input label={t('debts.owes')} aria-label={`${t('debts.owes')}, ${m.fullName}`} inputMode="decimal" placeholder="0" value={amounts[m.id]} error={amounts[m.id]!.trim() && !parseAmount(amounts[m.id]!, 'USD') ? t('pay.badAmount') : undefined} onChange={(e) => setAmounts({ ...amounts, [m.id]: e.target.value })} /></div>}
                    </li>
                  )
                })}
              </ul>
              {visible.length === 0 && <p className="mt-3 text-sm text-muted">{t('collect.none')}</p>}
            </>
          )}
        </Loaded>
      </Section>
      <Section title={`2. ${t('debts.when')}`} hint={t('debts.whenHint')}><ThreeDates query={calendar} chosen={chosenDates} onChange={setDates} /></Section>
      <Section title={`3. ${t('months.proof')}`}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={`${t('history.evidence')} (${t('common.optional')})`} hint={t('history.evidenceHint')} maxLength={300} value={evidence} onChange={(e) => setEvidence(e.target.value)} />
          <Input label={t('history.reason')} hint={t('history.reasonHint')} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      </Section>
      {problem ? <ErrorNote error={problem} /> : null}
      <Button type="submit" className="w-full" busy={checking} disabled={!ready}>{lines.length ? t('debts.check', { count: lines.length }) : t('history.check')}</Button>
    </form>
  )
}
