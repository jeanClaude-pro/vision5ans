import { Check, CircleAlert } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Button, Card, ErrorNote, Input, Loaded, PageTitle, Rows, Section, Select } from '../../components/ui'
import { ApiError, send, useApi } from '../../lib/api'
import { cx } from '../../lib/cx'
import { errorText } from '../../lib/errors'
import { addMonthsTo, formatMoney, formatMonth, formatMonthYear, monthOf, parseAmount } from '../../lib/format'
import type { HistoryStatus, Method, MonthsPicture, MonthsPreview } from '../../lib/types'
import { useAction } from '../../lib/useAction'

const METHODS: Method[] = ['CASH', 'MOBILE_MONEY', 'BANK']
const between = (from: string, to: string) => {
  const list: string[] = []
  for (let m = from; m <= to && list.length < 60; m = addMonthsTo(m, 1)) list.push(m)
  return list
}

/** "These people contributed this much every month": chosen on one screen, checked, then sent for approval. */
export function HistoryMonths() {
  const { t } = useTranslation()
  const status = useApi<HistoryStatus>('/history/status')
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={t('months.title')} back="/history" />
      <Loaded query={status}>{(s) => (s.cutoverOn ? <Editor cutover={s.cutoverOn} /> : <ErrorNote error={new ApiError('CUTOVER_MISSING')} />)}</Loaded>
    </div>
  )
}

function Editor({ cutover }: { cutover: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  // The month of the first day in the app only counts when it did not start on the first.
  const last = cutover.endsWith('-01') ? addMonthsTo(monthOf(cutover), -1) : monthOf(cutover)
  const [from, setFrom] = useState(last)
  const [to, setTo] = useState(last)
  const [amount, setAmount] = useState('')
  const [day, setDay] = useState('1')
  const [method, setMethod] = useState('')
  const [evidence, setEvidence] = useState('')
  const [reason, setReason] = useState(t('months.defaultReason'))
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  /** Someone who paid another amount, and the months someone did not pay. */
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [skipped, setSkipped] = useState<Set<string>>(new Set())
  const [review, setReview] = useState<{ body: object; result: MonthsPreview } | null>(null)
  const [checking, setChecking] = useState(false)
  const [problem, setProblem] = useState<unknown>(null)
  const { run, busy, error, clear } = useAction()
  const months = between(from, to)
  const picture = useApi<MonthsPicture>('/history/months', { from, to })
  const choices = Array.from({ length: 60 }, (_, i) => addMonthsTo(last, -i))
  const taken = new Map(picture.data?.taken.map((x) => [`${x.memberId}:${x.month}`, x]))
  const cell = (id: string, m: string) => `${id}:${m}`
  const wanted = (id: string) => months.filter((m) => !taken.has(cell(id, m)) && !skipped.has(cell(id, m)))
  const amountFor = (id: string) => parseAmount(amounts[id]?.trim() || amount, 'USD')
  const lines = (picture.data?.members ?? []).filter((m) => chosen.has(m.id)).map((m) => ({ ...m, months: wanted(m.id), value: amountFor(m.id) })).filter((m) => m.months.length > 0)
  const count = lines.reduce((n, l) => n + l.months.length, 0)
  const ready = count > 0 && count <= 2000 && lines.every((l) => l.value) && reason.trim().length >= 3
  const toggle = (set: Set<string>, key: string) => {
    const next = new Set(set)
    if (!next.delete(key)) next.add(key)
    return next
  }
  const visible = picture.data?.members.filter((m) => `${m.fullName} ${m.reference}`.toLowerCase().includes(search.trim().toLowerCase())) ?? []
  const allVisible = visible.length > 0 && visible.every((m) => chosen.has(m.id))

  const check = async () => {
    const body = {
      members: lines.map((l) => ({ memberId: l.id, amount: l.value, months: l.months })), dayOfMonth: Number(day), reason: reason.trim(),
      ...(method ? { method } : {}), ...(evidence.trim() ? { evidence: evidence.trim() } : {}),
    }
    setChecking(true)
    setProblem(null)
    try {
      setReview({ body, result: await send<MonthsPreview>('post', '/history/months/preview', body) })
      window.scrollTo({ top: 0 })
    } catch (cause) {
      setProblem(cause)
    } finally {
      setChecking(false)
    }
  }
  const save = async () => {
    const ok = await run<{ id: string }>('post', '/history/months', review!.body, t('history.submitted'))
    if (ok) void navigate(`/history/import/${ok.result.id}`, { replace: true })
  }
  const nameOf = (id: string) => picture.data?.members.find((m) => m.id === id)?.fullName ?? ''

  if (review) {
    const r = review.result
    return (
      <div className="space-y-5">
        <Card>
          <p className="text-sm text-muted">{t('months.total')}</p>
          <p className="money mt-1 text-4xl font-bold tracking-tight">{formatMoney(r.total, 'USD')}</p>
          <Rows className="mt-3" rows={[[t('months.members'), r.members], [t('months.count'), r.valid], [t('operation.date'), t('months.dayEach', { day: day === '1' ? t('months.first') : day })], [t('method.label'), t(`method.${(method || 'UNKNOWN') as Method}`)]]} />
        </Card>
        <Card>
          <h2 className="font-semibold">{t('months.detail')}</h2>
          <ul className="mt-2 divide-y divide-line">
            {lines.map((l) => <li key={l.id} className="flex items-start justify-between gap-4 py-3"><span className="min-w-0"><span className="block font-medium">{l.fullName}</span><span className="block text-[0.8125rem] text-muted">{l.months.map((m) => formatMonthYear(`${m}-15`)).join(', ')}</span></span><span className="money shrink-0 text-right font-semibold">{l.months.length} × {formatMoney(l.value!, 'USD')}</span></li>)}
          </ul>
        </Card>
        {r.errorCount > 0 && (
          <div className="rounded-2xl bg-danger-tint px-4 py-3 text-sm text-danger" role="alert">
            <p className="flex items-center gap-2 font-semibold"><CircleAlert className="size-4 shrink-0" aria-hidden />{t('months.problems')}</p>
            <ul className="mt-2 space-y-1.5">{r.errors.map((e) => <li key={cell(e.memberId, e.month)}><b>{nameOf(e.memberId)}, {formatMonthYear(`${e.month}-15`)}</b> : {errorText(new ApiError(e.code, e.details))}</li>)}</ul>
          </div>
        )}
        <p className="rounded-2xl bg-sunken px-4 py-3 text-sm text-muted">{t('history.approvalNote')}</p>
        {error ? <ErrorNote error={error} /> : null}
        <div className="flex gap-3">
          <Button variant="secondary" disabled={busy} onClick={() => { setReview(null); clear() }}>{t('common.back')}</Button>
          <Button className="flex-1" busy={busy} disabled={r.errorCount > 0} onClick={() => void save()}>{t('history.submit')}</Button>
        </div>
      </div>
    )
  }

  const monthSelect = (label: string, value: string, set: (m: string) => void) => (
    <Select label={label} value={value} onChange={(e) => set(e.target.value)}>{choices.map((m) => <option key={m} value={m}>{formatMonthYear(`${m}-15`)}</option>)}</Select>
  )
  return (
    <form className="space-y-8" onSubmit={(e) => { e.preventDefault(); void check() }}>
      <p className="-mt-3 text-[0.9375rem] text-muted">{t('months.intro')}</p>
      <Section title={`1. ${t('months.which')}`}>
        <div className="grid grid-cols-2 gap-3">
          {monthSelect(t('months.from'), from, (m) => { setFrom(m); if (m > to) setTo(m) })}
          {monthSelect(t('months.to'), to, (m) => { setTo(m); if (m < from) setFrom(m) })}
        </div>
      </Section>
      <Section title={`2. ${t('months.howMuch')}`}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label={t('months.amount')} inputMode="decimal" placeholder="0" value={amount} error={amount.trim() && !parseAmount(amount, 'USD') ? t('pay.badAmount') : undefined} onChange={(e) => setAmount(e.target.value)} />
          <Select label={t('months.day')} value={day} onChange={(e) => setDay(e.target.value)}>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{t('months.dayN', { day: i ? i + 1 : t('months.first') })}</option>)}</Select>
          <Select label={t('method.label')} value={method} onChange={(e) => setMethod(e.target.value)}><option value="">{t('method.UNKNOWN')}</option>{METHODS.map((m) => <option key={m} value={m}>{t(`method.${m}`)}</option>)}</Select>
        </div>
      </Section>
      <Section title={`3. ${t('months.who')}`} hint={t('months.whoHint')}>
        <Loaded query={picture}>
          {() => (
            <>
              <div className="mb-3 flex items-end gap-3">
                <div className="min-w-0 flex-1"><Input label={t('common.search')} type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
                <Button variant="secondary" onClick={() => setChosen((now) => { const next = new Set(now); for (const m of visible) if (allVisible) next.delete(m.id); else next.add(m.id); return next })}>{t(allVisible ? 'months.noneOf' : 'months.all')}</Button>
              </div>
              <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
                {visible.map((m) => {
                  const on = chosen.has(m.id)
                  return (
                    <li key={m.id} className={cx('px-4 py-3', on && 'bg-tint/40')}>
                      <label className="flex min-h-10 cursor-pointer items-center gap-3">
                        <input type="checkbox" className="size-5 shrink-0 accent-brand" checked={on} onChange={() => setChosen(toggle(chosen, m.id))} />
                        <span className="min-w-0 flex-1"><span className="block truncate font-medium">{m.fullName}</span><span className="block text-[0.8125rem] text-muted">{m.reference}</span></span>
                        {on && <span className="shrink-0 text-sm text-muted">{t('months.countMonths', { count: wanted(m.id).length })}</span>}
                      </label>
                      {on && (
                        <div className="mt-2 space-y-3 pb-2 sm:pl-8">
                          <div className="flex flex-wrap gap-2" role="group" aria-label={t('months.monthsOf', { name: m.fullName })}>
                            {months.map((x) => {
                              const had = taken.get(cell(m.id, x))
                              const active = !had && !skipped.has(cell(m.id, x))
                              const label = `${formatMonth(x)} ${x.slice(2, 4)}`
                              return had
                                ? <span key={x} title={t('months.already', { amount: formatMoney(had.amount, 'USD') })} className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-sunken px-3 text-sm text-muted"><Check className="size-4" aria-hidden />{label} · {formatMoney(had.amount, 'USD')}</span>
                                : <button key={x} type="button" aria-pressed={active} onClick={() => setSkipped(toggle(skipped, cell(m.id, x)))} className={cx('min-h-10 rounded-xl border px-3 text-sm font-medium transition', active ? 'border-brand bg-brand text-surface' : 'border-line bg-surface text-muted line-through')}>{label}</button>
                            })}
                          </div>
                          <div className="max-w-48"><Input label={t('months.otherAmount')} inputMode="decimal" placeholder={amount || '0'} value={amounts[m.id] ?? ''} error={amounts[m.id]?.trim() && !amountFor(m.id) ? t('pay.badAmount') : undefined}
                            onChange={(e) => setAmounts({ ...amounts, [m.id]: e.target.value })} /></div>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
              {visible.length === 0 && <p className="mt-3 text-sm text-muted">{t('collect.none')}</p>}
              <p className="mt-3 text-sm text-muted">{t('months.takenHint')}</p>
            </>
          )}
        </Loaded>
      </Section>
      <Section title={`4. ${t('months.proof')}`}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={`${t('history.evidence')} (${t('common.optional')})`} hint={t('history.evidenceHint')} maxLength={300} value={evidence} onChange={(e) => setEvidence(e.target.value)} />
          <Input label={t('history.reason')} hint={t('history.reasonHint')} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      </Section>
      {problem ? <ErrorNote error={problem} /> : null}
      <Button type="submit" className="w-full" busy={checking} disabled={!ready}>{count ? t('months.check', { count }) : t('history.check')}</Button>
    </form>
  )
}
