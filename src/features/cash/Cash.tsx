import { ArrowRight, Banknote, CalendarDays, Check, CircleAlert, ClipboardCheck, HandCoins, Scale, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ReasonSheet } from '../../components/MoneyFlow'
import { Badge, Button, Card, Empty, ErrorNote, Input, Loaded, More, PageTitle, Rows, Section, SectionLink, Segmented, Sheet } from '../../components/ui'
import { useApi, useHistory } from '../../lib/api'
import { cx } from '../../lib/cx'
import { formatDateTime, formatDay, formatMoney, formatShortDay, isZero } from '../../lib/format'
import type { CashCount, CashPicture, Money } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { useMe } from '../../stores/session'

const money = (v: Money) => formatMoney(v, 'USD')

/** Where the group's money is, worked out from the books. The only thing typed here is what was really counted. */
export function Cash() {
  const { t } = useTranslation()
  const { user } = useMe()
  const boss = user.role === 'SUPERADMIN'
  const query = useApi<CashPicture>('/cash')
  const [counting, setCounting] = useState(false)
  return (
    <>
      <PageTitle title={t('cash.title')} back={boss ? '/more' : '/'} action={<Button icon={ClipboardCheck} className="px-4" onClick={() => setCounting(true)}>{t('cash.count')}</Button>} />
      <Loaded query={query}>
        {(c) => (
          <div className="space-y-8">
            <Where picture={c} />
            <div className="grid items-start gap-x-8 gap-y-8 lg:grid-cols-[1.3fr_1fr]">
              <div className="min-w-0 space-y-8"><Borrowers picture={c} boss={boss} /></div>
              <div className="min-w-0 space-y-8">
                {c.forecast && <Forecast f={c.forecast} available={c.available} />}
                <Section title={t('cash.coming')} hint={t('cash.comingHint')}>
                  {c.coming.length === 0 ? <Empty icon={CalendarDays} title={t('cash.nothingComing')} /> : (
                    <ul className="divide-y divide-line rounded-3xl border border-line bg-surface px-4 shadow-card">
                      {c.coming.map((d) => <li key={d.day} className="flex items-center justify-between gap-3 py-3"><span><span className="block font-medium">{formatDay(d.day)}</span><span className="block text-[0.8125rem] text-muted">{t('cash.people', { count: d.people })}</span></span><span className="money font-semibold">{money(d.amount)}</span></li>)}
                    </ul>
                  )}
                </Section>
                <Counts last={c.lastCount} boss={boss} />
              </div>
            </div>
          </div>
        )}
      </Loaded>
      {counting && <CountSheet onClose={() => setCounting(false)} />}
    </>
  )
}

/** Two halves of the same money: in the till, and with the people who borrowed it. */
function Where({ picture: c }: { picture: CashPicture }) {
  const { t } = useTranslation()
  const total = Number(c.together)
  const share = total > 0 ? Math.round((Number(c.cash) / total) * 100) : 0
  return (
    <div className="overflow-hidden rounded-[1.75rem] bg-emerald-deep text-white shadow-card">
      <div className="grid sm:grid-cols-2">
        <div className="p-5 sm:p-6">
          <p className="flex items-center gap-2 text-[0.9375rem] text-white/80"><Banknote className="size-5" aria-hidden />{t('cash.inTill')}</p>
          <p className="money mt-1 text-[2.25rem] leading-tight font-bold tracking-tight">{money(c.cash)}</p>
          <p className="mt-1 text-sm text-white/80">{t('cash.canLend', { amount: money(c.available) })}</p>
        </div>
        <div className="border-t border-white/15 p-5 sm:border-t-0 sm:border-l sm:p-6">
          <p className="flex items-center gap-2 text-[0.9375rem] text-white/80"><HandCoins className="size-5" aria-hidden />{t('cash.withPeople')}</p>
          <p className="money mt-1 text-[2.25rem] leading-tight font-bold tracking-tight">{money(c.lent)}</p>
          <p className="mt-1 text-sm text-white/80">{t('cash.people', { count: c.borrowers })}{!isZero(c.late) && <span className="font-semibold text-gold"> · {t('cash.late', { amount: money(c.late) })}</span>}</p>
        </div>
      </div>
      {total > 0 && (
        <div className="px-5 pb-5 sm:px-6">
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={t('cash.split', { cash: share, lent: 100 - share })}><span className="bg-emerald-bright" style={{ width: `${share}%` }} /><span className="flex-1 bg-gold" /></div>
          <p className="mt-2 flex justify-between text-sm text-white/80"><span>{share} %</span><span>{t('cash.together', { amount: money(c.together) })}</span><span>{100 - share} %</span></p>
        </div>
      )}
      <details className="group border-t border-white/15 px-5 sm:px-6">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">{t('cash.detail')}<ArrowRight className="size-4 transition group-open:rotate-90" aria-hidden /></summary>
        <dl className="space-y-2 pb-5 text-sm">
          {([['method.CASH', c.inHand], ...(isZero(c.mobileMoney) ? [] : [['method.MOBILE_MONEY', c.mobileMoney]]), ...(isZero(c.bank) ? [] : [['method.BANK', c.bank]]), ['overview.reserved', c.reserved], ['overview.companyHeld', c.companyHeld], ['overview.available', c.available]] as ['method.CASH', Money][])
            .map(([label, value]) => <div key={label} className="flex justify-between gap-4"><dt className="text-white/80">{t(label)}</dt><dd className="money font-semibold">{money(value)}</dd></div>)}
        </dl>
      </details>
    </div>
  )
}

function Borrowers({ picture, boss }: { picture: CashPicture; boss: boolean }) {
  const { t } = useTranslation()
  const [show, setShow] = useState<'ALL' | 'LATE' | 'DATES'>('ALL')
  const late = picture.loans.filter((l) => l.overdue)
  const undated = picture.loans.filter((l) => l.needsDates)
  const items = show === 'LATE' ? late : show === 'DATES' ? undated : picture.loans
  return (
    <Section title={t('cash.who')} action={<SectionLink to="/history/debts">{t('cash.writeDebts')}</SectionLink>}>
      {picture.loans.length === 0 ? <Empty icon={HandCoins} title={t('cash.nobody')} hint={t('cash.nobodyHint')} /> : (
        <>
          {late.length + undated.length > 0 && <div className="mb-4"><Segmented showLabel={false} label={t('common.filter')} value={show} onChange={setShow} options={[{ value: 'ALL' as const, label: `${t('common.all')} (${picture.loans.length})` }, ...(late.length ? [{ value: 'LATE' as const, label: `${t('loan.overdue')} (${late.length})` }] : []), ...(undated.length ? [{ value: 'DATES' as const, label: `${t('cash.noDates')} (${undated.length})` }] : [])]} /></div>}
          {boss && show === 'DATES' && <p className="mb-3 text-sm text-muted">{t('cash.noDatesHint')}</p>}
          <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
            {items.map((l) => (
              <li key={l.id}>
                <Link to={`/loans/${l.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-sunken/60 focus-visible:-outline-offset-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{l.member?.fullName ?? '–'}</span>
                    <span className={cx('block text-[0.8125rem]', l.overdue ? 'font-medium text-danger' : 'text-muted')}>{l.nextDueOn ? <>{l.overdue ? t('loan.lateSince', { date: formatShortDay(l.nextDueOn) }) : t('loan.dueOn', { date: formatShortDay(l.nextDueOn) })} · {money(l.nextAmount)}</> : t('cash.noDates')}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="money block font-semibold">{money(l.left)}</span>
                    {l.parts !== null && <span className="mt-1 flex items-center justify-end gap-1" role="img" aria-label={t('parts.paidOf', { paid: l.paidParts ?? 0, count: l.parts })}>{Array.from({ length: l.parts }, (_, i) => <span key={i} className={cx('h-1.5 w-5 rounded-full', i < (l.paidParts ?? 0) ? 'bg-emerald-bright' : 'bg-line')} />)}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  )
}

function Forecast({ f, available }: { f: NonNullable<CashPicture['forecast']>; available: Money }) {
  const { t } = useTranslation()
  const short = f.after.startsWith('-')
  return (
    <Section title={t('cash.forecast', { date: formatShortDay(f.day) })} action={<SectionLink to={`/dates/${f.dateId}`}>{t('cash.seeDate')}</SectionLink>}>
      <Card>
        <Rows rows={[
          [t('cash.now'), money(available)], [t('cash.plusContributions'), `+ ${money(f.contributions)}`], [t('cash.plusRepayments'), `+ ${money(f.repayments)}`],
          f.receivers > 0 && [t('cash.minusLoans', { count: f.receivers }), `− ${money(f.handOver)}`], [t('cash.after'), <b key="a" className={cx('text-lg', short ? 'text-danger' : 'text-positive')}>{money(f.after)}</b>],
        ]} />
        <p className={cx('mt-2 text-sm', short ? 'font-medium text-danger' : 'text-muted')}>{t(short ? 'cash.notEnough' : 'cash.ifEveryone')}</p>
      </Card>
    </Section>
  )
}

// ───────────── Counting

const LOOK: Record<CashCount['state'], { tone: 'positive' | 'danger' | 'neutral'; icon: LucideIcon }> = { EXACT: { tone: 'positive', icon: Check }, GAP: { tone: 'danger', icon: CircleAlert }, CORRECTED: { tone: 'neutral', icon: Check } }
const signed = (v: Money) => (isZero(v) || v.startsWith('-') ? money(v) : `+ ${money(v)}`)

function Counts({ last, boss }: { last: CashCount | null; boss: boolean }) {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  const [fixing, setFixing] = useState<CashCount | null>(null)
  const history = useHistory<CashCount>(all ? '/cash/counts' : null, { limit: 10 })
  const { run, busy, error, clear } = useAction()
  const items = all && history.data ? history.data : last ? [last] : []
  const close = () => { setFixing(null); clear() }
  return (
    <Section title={t('cash.counts')} action={last && !all && <button type="button" className="-my-2 rounded-lg px-1 py-3 text-sm font-semibold text-brand hover:underline" onClick={() => setAll(true)}>{t('common.seeAll')}</button>}>
      {items.length === 0 ? <Empty icon={Scale} title={t('cash.neverCounted')} hint={t('cash.neverCountedHint')} /> : (
        <ul className="space-y-3">
          {items.map((c) => (
            <li key={c.id}><Card>
              <div className="flex items-start justify-between gap-3"><div><p className="text-sm text-muted">{t('cash.counted')}</p><p className="money text-2xl font-bold tracking-tight">{money(c.counted)}</p></div><Badge {...LOOK[c.state]}>{c.state === 'EXACT' ? t('cash.exact') : signed(c.gap)}</Badge></div>
              <p className="mt-2 text-sm text-muted">{t('cash.expected', { amount: money(c.expected) })}<span className="block">{c.countedBy?.fullName}, {formatDateTime(c.createdAt)}</span>{c.note && <span className="block">{c.note}</span>}</p>
              {c.state === 'CORRECTED' && <p className="mt-2 text-sm">{t('cash.correctedBy', { name: c.correctedBy?.fullName ?? '' })} : {c.reason}</p>}
              {c.state === 'GAP' && c.id === last?.id && (boss ? <Button variant="secondary" className="mt-3 w-full" onClick={() => setFixing(c)}>{t('cash.correct')}</Button> : <p className="mt-2 text-sm font-medium text-notice">{t('cash.waitBoss')}</p>)}
            </Card></li>
          ))}
        </ul>
      )}
      {all && <More query={history} />}
      {fixing && (
        <ReasonSheet title={t('cash.correctTitle', { amount: signed(fixing.gap) })} hint={t('cash.correctHint')} confirm={t('cash.correct')} busy={busy} error={error ? <ErrorNote error={error} /> : null} onClose={close}
          onSubmit={(reason) => void run('post', `/cash/counts/${fixing.id}/correct`, { reason }, t('cash.corrected')).then((ok) => ok && close())} />
      )}
    </Section>
  )
}

/** The person types what they counted first. What the app expected is only said afterwards, so it cannot be copied. */
function CountSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const [done, setDone] = useState<{ counted: Money; expected: Money; gap: Money } | null>(null)
  const { run, busy, error } = useAction()
  const clean = text.replace(/[\s\u202f\u00a0]/g, '').replace(',', '.')
  const value = /^\d{1,12}(\.\d{1,2})?$/.test(clean) ? clean : null
  if (done) {
    const exact = isZero(done.gap)
    return (
      <Sheet title={t('cash.count')} onClose={onClose}>
        <div className="py-3 text-center" role="status">
          <span className={cx('mx-auto grid size-16 place-items-center rounded-full', exact ? 'bg-emerald-bright text-white' : 'bg-danger-tint text-danger')}>{exact ? <Check className="size-8" aria-hidden /> : <CircleAlert className="size-8" aria-hidden />}</span>
          <p className="mt-4 text-lg font-semibold">{t(exact ? 'cash.allGood' : done.gap.startsWith('-') ? 'cash.missing' : 'cash.extra', { amount: money(done.gap.replace('-', '')) })}</p>
        </div>
        <Rows rows={[[t('cash.counted'), money(done.counted)], [t('cash.appSays'), money(done.expected)], !exact && [t('cash.gap'), <b key="g" className="text-danger">{signed(done.gap)}</b>]]} />
        {!exact && <p className="mt-3 rounded-2xl bg-notice-tint px-4 py-3 text-sm text-notice">{t('cash.gapHint')}</p>}
        <Button className="mt-5 w-full" onClick={onClose}>{t('pay.finish')}</Button>
      </Sheet>
    )
  }
  return (
    <Sheet title={t('cash.count')} onClose={onClose} locked={busy}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void run<{ counted: Money; expected: Money; gap: Money }>('post', '/cash/counts', { counted: value, ...(note.trim() ? { note: note.trim() } : {}) }).then((ok) => ok && setDone(ok.result)) }}>
        <p className="text-[0.9375rem] text-muted">{t('cash.countHint')}</p>
        <Input label={t('cash.countLabel')} inputMode="decimal" autoComplete="off" placeholder="0" className="money h-16 text-3xl font-bold" value={text} error={text.trim() && !value ? t('pay.badAmount') : undefined} onChange={(e) => setText(e.target.value)} />
        <Input label={`${t('pay.note')} (${t('common.optional')})`} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        {error ? <ErrorNote error={error} /> : null}
        <Button type="submit" className="w-full" busy={busy} disabled={!value}>{t('cash.check')}</Button>
      </form>
    </Sheet>
  )
}
