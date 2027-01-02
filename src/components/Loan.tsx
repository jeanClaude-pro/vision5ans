import { Check, CircleAlert, CircleDashed, CircleDot, Clock, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cx } from '../lib/cx'
import { formatDay, formatMoney, formatRate, formatShortDay, isZero } from '../lib/format'
import type { Currency, Instalment, InstalmentStatus, Loan, Money } from '../lib/types'
import { useUi } from '../stores/ui'
import { Amount, LoanBadge } from './financial'
import { Parts } from './Parts'
import { Card, Explain, Rows, Section } from './ui'

const STATUS: Record<InstalmentStatus, { icon: LucideIcon; tone: string }> = {
  PAID: { icon: Check, tone: 'text-positive' }, PARTIAL: { icon: CircleDot, tone: 'text-notice' }, DUE: { icon: Clock, tone: 'text-notice' },
  OVERDUE: { icon: CircleAlert, tone: 'text-danger' }, UPCOMING: { icon: CircleDashed, tone: 'text-muted' },
}

/** One line per month: when, how much, and how that amount is made up. */
export function Schedule({ items, currency, title, hint }: { items: Instalment[]; currency: Currency; title: string; hint?: string }) {
  const { t } = useTranslation()
  const money = (v: Money) => formatMoney(v, currency)
  return (
    <Section title={title} {...(hint ? { hint } : {})}>
      <ol className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface px-4">
        {items.map((i) => {
          const s = i.status && STATUS[i.status]
          return (
            <li key={i.number} className="flex items-center gap-3 py-3.5">
              <span className={cx('grid size-9 shrink-0 place-items-center rounded-full bg-sunken text-sm font-semibold', s?.tone)}>{s ? <s.icon className="size-5" aria-hidden /> : i.number}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{formatDay(i.dueOn)}</span>
                <span className="block text-[0.8125rem] text-muted">{t('loan.madeOf', { principal: money(i.principal), interest: money(i.interest) })}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="money block font-semibold">{money(i.payment)}</span>
                {i.status && <span className={cx('text-[0.8125rem] font-medium', s?.tone)}>{i.status === 'PARTIAL' ? t('loan.paidPart', { amount: money(i.paid!) }) : t(`instalment.${i.status}`)}</span>}
              </span>
            </li>
          )
        })}
      </ol>
    </Section>
  )
}

const FIXED = ['UPFRONT', 'HISTORICAL']

/** How much of the capital is repaid, in words and as a bar. */
export function LoanProgress({ loan, className }: { loan: Loan; className?: string }) {
  const { t } = useTranslation()
  return (
    <div className={className}>
      <div className="h-2.5 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-label={t('loan.progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={loan.paidPercent}>
        <div className="h-full rounded-full bg-emerald-bright" style={{ width: `${loan.paidPercent}%` }} />
      </div>
      <p className="mt-2 text-sm text-muted">{t('loan.progressText', { percent: loan.paidPercent })}</p>
    </div>
  )
}

/** The whole file of a loan: dates, people, interest and its shares. What nobody recorded is said to be missing. */
export function LoanFacts({ loan }: { loan: Loan }) {
  const { t } = useTranslation()
  const money = (v: Money) => <Amount value={v} currency={loan.currency} always={Boolean(loan.partner)} />
  const past = loan.origin !== 'CURRENT'
  const unknown = <span className="font-normal text-muted">{t('fiche.unknown')}</span>
  const paid = isZero(loan.interestOutstanding)
  return (
    <Rows rows={[
      [t('operation.reference'), loan.reference],
      Boolean(loan.originalRef) && [t('history.originalRef'), loan.originalRef],
      !past && [t('loan.requestedOn'), formatDay(loan.createdAt)],
      !past && Boolean(loan.approvedAt) && [t('loan.approvedOn'), <>{formatDay(loan.approvedAt!)}{loan.approvedBy && <span className="block text-[0.8125rem] font-normal text-muted">{t('fiche.by', { name: loan.approvedBy.fullName })}</span>}</>],
      Boolean(loan.disbursedOn) && [t('loan.since'), <>{loan.missing.includes('DATE') ? unknown : formatDay(loan.disbursedOn!)}{loan.disbursedBy && <span className="block text-[0.8125rem] font-normal text-muted">{t('fiche.by', { name: loan.disbursedBy.fullName })}</span>}</>],
      Boolean(loan.termMonths) && [t('loan.term'), t('loan.months', { count: loan.termMonths! })],
      Boolean(loan.disbursedOn) && FIXED.includes(loan.interestRule ?? '') && !loan.parts && [t('loan.deadline'), loan.dueOn ? formatDay(loan.dueOn) : unknown],
      [t(loan.missing.includes('BORROWED') ? 'debts.written' : 'loan.borrowed'), money(loan.amount)],
      [t(loan.interestRule === 'FULL_MONTH' || loan.interestRule === 'DAILY' ? 'loan.rateMonthly' : 'loan.rate'), loan.rateBps === null ? unknown : formatRate(loan.rateBps)],
      [t('loan.interestTotal'), loan.missing.includes('INTEREST') && isZero(loan.interestTotal) ? unknown : money(loan.interestTotal)],
      loan.groupInterest !== null && [t('operation.groupShare'), money(loan.groupInterest)],
      loan.companyInterest !== null && [t('operation.companyShare'), money(loan.companyInterest)],
      Boolean(loan.disbursedOn) && [t('loan.interestState'), paid ? <>{t('instalment.PAID')}{loan.interestPaidOn && <span className="block text-[0.8125rem] font-normal text-muted">{formatDay(loan.interestPaidOn)}</span>}</> : <>{t('loan.interestDue')} : {money(loan.interestOutstanding)}</>],
      Boolean(loan.closedAt) && [t('loan.closedOn'), formatDay(loan.closedAt!)],
      Boolean(loan.purpose) && [t('loan.purposeShort'), loan.purpose],
      Boolean(loan.reason) && [t('loan.reason'), loan.reason],
    ]} />
  )
}

/** Everything about one loan. Used by the partner, the admin and the superadmin. */
export function LoanBody({ loan }: { loan: Loan }) {
  const { t } = useTranslation()
  const money = (v: Money) => <Amount value={v} currency={loan.currency} always={Boolean(loan.partner)} />
  const active = loan.status === 'ACTIVE'
  const waiting = loan.status === 'SUBMITTED' || loan.status === 'APPROVED'
  const fixed = FIXED.includes(loan.interestRule ?? '')
  const hidden = useUi((s) => s.hidden) && !loan.partner
  return (
    <div className="space-y-8">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-muted">{active ? t('loan.dueToday') : t('loan.borrowed')}</p>
          <LoanBadge loan={loan} />
        </div>
        <p className="mt-1 text-4xl font-bold tracking-tight">{money(active ? loan.totalDue : loan.amount)}</p>
        {active && <p className="mt-1 text-sm text-muted">{t(fixed ? 'loan.dueTodayFixed' : 'loan.dueTodayHint')}</p>}
        {waiting && loan.interestRule === 'UPFRONT' && <p className="mt-3 rounded-2xl bg-tint px-4 py-3 text-[0.9375rem] text-brand">{t(loan.partner ? 'loan.atPayoutStaff' : 'loan.atPayout', { interest: formatMoney(loan.interestTotal, loan.currency), amount: formatMoney(loan.amount, loan.currency) })}</p>}

        {loan.disbursedOn && loan.status !== 'CANCELLED' && <LoanProgress loan={loan} className="mt-5" />}
        {active && loan.nextDueOn && (
          <div className={cx('mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-2xl px-4 py-3 text-[0.9375rem]', loan.overdue ? 'bg-danger-tint text-danger' : 'bg-sunken')}>
            <span>{t(fixed && !loan.parts ? 'loan.deadlineTitle' : 'loan.nextPayment')}, {loan.overdue ? t('loan.lateSince', { date: formatDay(loan.nextDueOn) }) : t('loan.dueOn', { date: formatDay(loan.nextDueOn) })}</span>
            <span className="font-semibold">{money(loan.nextAmount)}</span>
          </div>
        )}
        <Rows className="mt-2" rows={[
          active && [t('loan.principalLeft'), money(loan.principalOutstanding)],
          active && !isZero(loan.interestOutstanding) && [t('loan.interestDue'), money(loan.interestOutstanding)],
          Boolean(loan.disbursedOn) && [t('loan.principalPaid'), money(loan.principalPaid)],
          Boolean(loan.disbursedOn) && [t('loan.interestPaid'), money(loan.interestPaid)],
        ]} />
      </Card>

      {loan.parts && (
        <Section title={t('parts.heading')} hint={t(loan.status === 'APPROVED' ? 'parts.hintWaiting' : 'parts.hint')}>
          <Card><Parts parts={loan.parts} currency={loan.currency} hidden={hidden} /></Card>
        </Section>
      )}

      {active && !fixed && loan.estimatedRemaining && (
        <Section title={t('loan.untilEnd')} hint={t('loan.untilEndHint')}>
          <Card className="py-2"><Rows rows={[
            [t('loan.dueToday'), money(loan.totalDue)],
            [t('loan.futureInterest'), money(loan.futureInterest!)],
            [t('loan.estimatedRemaining'), <b key="e">{money(loan.estimatedRemaining)}</b>],
            [t('loan.lastPayment'), formatDay(loan.lastDueOn!)],
          ]} /></Card>
        </Section>
      )}
      {loan.schedule && !fixed && loan.status !== 'REPAID' && <Schedule items={loan.schedule} currency={loan.currency} title={t('loan.schedule')} hint={t('loan.scheduleHint')} />}

      <Section title={t('loan.terms')}>
        <Card className="py-2"><LoanFacts loan={loan} /></Card>
        {loan.interestRule && <p className="mt-3 text-sm text-muted">{t(`policy.ruleHint${loan.interestRule}`)}</p>}
      </Section>

      {loan.charges && !fixed && loan.charges.length > 0 && (
        <Section title={t('loan.charges')} hint={t('loan.chargesHint')}>
          <ul className="divide-y divide-line rounded-3xl border border-line bg-surface px-4 text-[0.9375rem]">
            {loan.charges.map((c) => (
              <li key={c.from} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block">{formatShortDay(c.from)} – {formatDay(c.to)}</span>
                  <span className="block text-[0.8125rem] text-muted">{t('loan.chargesOn', { amount: formatMoney(c.base, loan.currency) })}</span>
                  {c.group && <span className="block text-[0.8125rem] text-muted">{t('loan.chargeSplit', { group: formatMoney(c.group, loan.currency), company: formatMoney(c.company!, loan.currency) })}</span>}
                </span>
                <span className="shrink-0 text-right"><span className="block font-semibold">{money(c.total)}</span>{c.paid === c.total && !isZero(c.total) && <span className="text-[0.8125rem] font-medium text-positive">{t('instalment.PAID')}</span>}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {active && <Explain topics={fixed ? ['interest', 'early', 'late'] : ['monthly', 'early']} />}
    </div>
  )
}
