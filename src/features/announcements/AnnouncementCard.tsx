import { HandCoins, Megaphone, PartyPopper, PiggyBank, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cx } from '../../lib/cx'
import { formatDateTime, formatDay, formatMoney, initials } from '../../lib/format'
import type { Announcement, AnnouncementKind } from '../../lib/types'
import { useDaysLeft } from '../../lib/useDaysLeft'

const ICON: Record<AnnouncementKind, LucideIcon> = { RECEIVERS: HandCoins, RECEIVED: PiggyBank, GENERAL: Megaphone }
const money = (v: string) => formatMoney(v, 'USD')

/** One announcement, as its reader may see it. What is only for them stands apart. */
export function AnnouncementCard({ item, footer }: { item: Omit<Announcement, 'id' | 'canWithdraw' | 'createdAt' | 'by'> & Partial<Pick<Announcement, 'createdAt' | 'by'>>; footer?: ReactNode }) {
  const { t } = useTranslation()
  const left = useDaysLeft()
  const Icon = ICON[item.kind]
  const { date, receivers, received } = item
  const title = item.title ?? (date ? t(`news.title${item.kind as 'RECEIVERS'}`, { date: formatDay(date.day) }) : t('news.title'))
  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
      <header className="flex items-start gap-3 p-5 pb-0">
        <span className={cx('grid size-11 shrink-0 place-items-center rounded-2xl', item.kind === 'GENERAL' ? 'bg-notice-tint text-notice' : 'bg-tint text-brand')}><Icon className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-snug font-bold tracking-tight">{title}</h3>
          <p className="text-[0.8125rem] text-muted">{[item.createdAt && formatDateTime(item.createdAt), item.by, date && !date.cancelled && date.daysLeft >= 0 && left(date.daysLeft)].filter(Boolean).join(' · ')}</p>
        </div>
      </header>
      <div className="space-y-4 p-5">
        {item.message && <p className="text-[0.9375rem] whitespace-pre-line">{item.message}</p>}
        {date?.cancelled && <p className="rounded-2xl bg-danger-tint px-4 py-3 text-sm font-medium text-danger">{t('news.cancelled')}</p>}
        {receivers?.mine && <p className="flex items-center gap-3 rounded-2xl bg-emerald-deep px-4 py-3.5 font-semibold text-white"><PartyPopper className="size-5 shrink-0 text-gold" aria-hidden />{t('news.youReceive', { amount: money(receivers.mine) })}</p>}
        {receivers && (
          <div>
            <p className="mb-2.5 text-sm text-muted">{t('news.chosen', { count: receivers.names.length })}{receivers.total && <> · <span className="money font-semibold text-ink">{t('news.inTotal', { amount: money(receivers.total) })}</span></>}</p>
            <ul className="flex flex-wrap gap-2">{receivers.names.map((name, i) => <li key={`${name}${i}`} className="flex min-w-0 items-center gap-2 rounded-full bg-sunken py-1 pr-3.5 pl-1 text-sm font-medium"><span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-deep text-[0.6875rem] font-bold text-white">{initials(name)}</span><span className="truncate">{name}</span></li>)}</ul>
          </div>
        )}
        {received && (
          <div>
            <p className="money text-3xl font-bold tracking-tight">{money(received.total)}</p>
            <p className="mt-0.5 text-sm text-muted">{t('news.receivedFrom', { count: received.people })}</p>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm"><div className="rounded-2xl bg-sunken px-3.5 py-2.5"><dt className="text-muted">{t('fiche.tab.contributions')}</dt><dd className="money font-semibold">{money(received.contributions)}</dd></div><div className="rounded-2xl bg-sunken px-3.5 py-2.5"><dt className="text-muted">{t('overview.repaid')}</dt><dd className="money font-semibold">{money(received.repayments)}</dd></div></dl>
            {received.mine && <p className="mt-3 rounded-2xl bg-tint px-4 py-3 text-sm font-medium text-brand">{t('news.youGave', { amount: money(received.mine) })}</p>}
          </div>
        )}
        {footer}
      </div>
    </article>
  )
}
