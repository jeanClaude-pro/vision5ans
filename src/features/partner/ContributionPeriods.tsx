import { Check, CircleDashed, CircleDot, Minus, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Amount } from '../../components/financial'
import { Card } from '../../components/ui'
import { cx } from '../../lib/cx'
import { formatMoney, formatMonthYear, formatShortDay, isZero } from '../../lib/format'
import type { Contributions, Period } from '../../lib/types'
import { useUi } from '../../stores/ui'

/** This week's or month's goal. Shown only when the superadmin set an expected amount. */
export function PeriodGoal({ data }: { data: Contributions }) {
  const { t } = useTranslation()
  const hidden = useUi((s) => s.hidden)
  if (!data.expected || data.period.percent === null) return null
  const done = data.period.percent === 100
  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-semibold">{t(`home.goal${data.frequency}` as 'home.goalMONTHLY')}</p>
        <p className="money text-sm text-muted">{hidden ? '••••' : t('home.monthOf', { amount: formatMoney(data.period.amount, data.currency), expected: formatMoney(data.expected, data.currency) })}</p>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-label={t('home.goal')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={data.period.percent}>
        <div className="h-full rounded-full bg-emerald-bright" style={{ width: `${data.period.percent}%` }} />
      </div>
      <p className={cx('mt-2 text-sm', done ? 'font-medium text-positive' : 'text-muted')}>
        {done ? t('home.monthDone') : hidden ? '' : t('home.missing', { amount: formatMoney(data.period.missing!, data.currency), date: formatShortDay(data.period.end) })}
      </p>
    </Card>
  )
}

const LOOK = { PAID: [Check, 'text-positive'], CURRENT: [CircleDashed, 'text-notice'], PARTIAL: [CircleDot, 'text-notice'], MISSED: [X, 'text-danger'], NONE: [Minus, 'text-muted'] } as const

export function PeriodList({ data }: { data: Contributions }) {
  const { t } = useTranslation()
  const label = (p: Period) => (data.frequency === 'WEEKLY' ? `${formatShortDay(p.start)} – ${formatShortDay(p.end)}` : formatMonthYear(p.start))
  return (
    <ul className="divide-y divide-line rounded-3xl border border-line bg-surface px-4">
      {[...data.periods].reverse().map((p) => {
        const [Icon, tone] = LOOK[p.status]
        return (
          <li key={p.start} className="flex min-h-13 items-center gap-3 py-2">
            <Icon className={cx('size-5 shrink-0', tone)} aria-hidden />
            <span className="flex-1 first-letter:uppercase">{label(p)}</span>
            <span className="text-right">
              {isZero(p.amount) ? <span className="text-muted">–</span> : <Amount value={p.amount} currency={data.currency} className="font-semibold" />}
              {data.expected && p.status !== 'NONE' && <span className={cx('block text-[0.8125rem] font-medium', tone)}>{t(`period.${p.status}`)}</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
