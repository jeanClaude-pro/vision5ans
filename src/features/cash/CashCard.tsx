import { ChevronRight, Landmark } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useApi } from '../../lib/api'
import { cx } from '../../lib/cx'
import { formatMoney } from '../../lib/format'
import type { CashPicture } from '../../lib/types'

/** The till and the money still with people, in two figures, on the home page of staff. */
export function CashCard({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { data } = useApi<CashPicture>('/cash')
  if (!data) return null
  const gap = data.lastCount?.state === 'GAP'
  return (
    <Link to="/cash" className={cx('block rounded-3xl border bg-surface p-4 shadow-card transition hover:border-brand/40 sm:p-5', gap ? 'border-danger/40' : 'border-line', className)}>
      <span className="flex items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-tint text-brand"><Landmark className="size-5" aria-hidden /></span><span className="min-w-0 flex-1"><span className="block text-lg leading-tight font-bold tracking-tight">{t('cash.title')}</span>{gap && <span className="block text-sm font-medium text-danger">{t('cash.gapOpen', { amount: formatMoney(data.lastCount!.gap, 'USD') })}</span>}</span><ChevronRight className="size-5 shrink-0 text-muted" aria-hidden /></span>
      <span className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3">
        <span className="min-w-0"><span className="money block text-lg font-bold">{formatMoney(data.cash, 'USD')}</span><span className="block text-[0.8125rem] leading-tight text-muted">{t('cash.inTill')}</span></span>
        <span className="min-w-0"><span className="money block text-lg font-bold">{formatMoney(data.lent, 'USD')}</span><span className="block text-[0.8125rem] leading-tight text-muted">{t('cash.withPeople')}</span></span>
      </span>
    </Link>
  )
}
