import { Check, CircleAlert, CircleDashed, CircleDot, Clock, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cx } from '../lib/cx'
import { daysUntil, formatDay, formatMoney, isZero } from '../lib/format'
import { useDaysLeft } from '../lib/useDaysLeft'
import type { Currency, InstalmentStatus, LoanPart } from '../lib/types'

const LOOK: Record<InstalmentStatus, { icon: LucideIcon; tone: string; dot: string }> = {
  PAID: { icon: Check, tone: 'text-positive', dot: 'bg-emerald-bright text-white' }, PARTIAL: { icon: CircleDot, tone: 'text-notice', dot: 'bg-notice-tint text-notice' },
  DUE: { icon: Clock, tone: 'text-notice', dot: 'bg-notice-tint text-notice' }, OVERDUE: { icon: CircleAlert, tone: 'text-danger', dot: 'bg-danger-tint text-danger' },
  UPCOMING: { icon: CircleDashed, tone: 'text-muted', dot: 'bg-sunken text-muted' },
}

/** The three parts of a loan on a line of time: what is paid, what is next, what is late. */
export function Parts({ parts, currency, hidden }: { parts: LoanPart[]; currency: Currency; hidden?: boolean }) {
  const { t } = useTranslation()
  const left = useDaysLeft()
  const money = (v: string) => (hidden ? '••••' : formatMoney(v, currency))
  const next = parts.find((p) => !isZero(p.left))?.number
  return (
    <ol className="relative">
      {parts.map((p, i) => {
        const look = LOOK[p.status]
        const part = !isZero(p.paid) && !isZero(p.left)
        return (
          <li key={p.number} className={cx('relative flex gap-3.5 pb-5 last:pb-0', p.status === 'UPCOMING' && p.number !== next && 'opacity-80')}>
            {i < parts.length - 1 && <span aria-hidden className={cx('absolute top-9 bottom-0 left-[1.0625rem] w-0.5', p.status === 'PAID' ? 'bg-emerald-bright' : 'bg-line')} />}
            <span className={cx('relative grid size-9 shrink-0 place-items-center rounded-full', look.dot)}><look.icon className="size-5" aria-hidden /></span>
            <span className="flex min-w-0 flex-1 items-start justify-between gap-x-3">
              <span className="min-w-0"><span className="block font-semibold">{formatDay(p.dueOn)}</span><span className="block text-[0.8125rem] text-muted">{t('parts.number', { n: p.number, count: parts.length })}{p.number === next && p.status !== 'OVERDUE' ? ` · ${left(daysUntil(p.dueOn))}` : ''}</span></span>
              <span className="shrink-0 text-right"><span className={cx('money block font-semibold', p.status === 'PAID' && 'text-muted')}>{money(p.amount)}</span>
                <span className={cx('block text-[0.8125rem] font-medium', look.tone)}>{part ? t('parts.left', { amount: money(p.left) }) : t(`instalment.${p.status}`)}</span></span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
