import { CalendarDays, Check, ChevronRight, Clock, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Badge, type Tone } from '../../components/ui'
import { cx } from '../../lib/cx'
import { formatDay } from '../../lib/format'
import { useDaysLeft } from '../../lib/useDaysLeft'
import type { DateHead, NextForStaff, ReceiverState } from '../../lib/types'

export function DateBadge({ date }: { date: Pick<DateHead, 'state' | 'daysLeft'> }) {
  const left = useDaysLeft()
  const tone: Record<DateHead['state'], Tone> = { PLANNED: 'neutral', SOON: 'notice', PAST: 'neutral', CANCELLED: 'danger' }
  const { t } = useTranslation()
  return <Badge tone={tone[date.state]} icon={date.state === 'SOON' ? Clock : CalendarDays}>{date.state === 'CANCELLED' ? t('agenda.cancelled') : left(date.daysLeft)}</Badge>
}

const RECEIVER: Record<ReceiverState, { tone: Tone; icon: LucideIcon }> = {
  TO_ASK: { tone: 'notice', icon: Clock }, ASKED: { tone: 'notice', icon: Clock }, APPROVED: { tone: 'positive', icon: Check }, RECEIVED: { tone: 'positive', icon: Check }, HAS_LOAN: { tone: 'danger', icon: Clock },
}
export function ReceiverBadge({ state }: { state: ReceiverState }) {
  const { t } = useTranslation()
  return <Badge {...RECEIVER[state]}>{t(`agenda.receiver.${state}`)}</Badge>
}

/** The next date on the home page of staff. */
export function StaffNextDate({ next, className }: { next: NextForStaff; className?: string }) {
  const { t } = useTranslation()
  const parts = [['contributions', next.contributions], ['repayments', next.repayments], ['receivers', next.receivers]] as const
  return (
    <Link to={`/dates/${next.id}`} className={cx('block rounded-3xl border bg-surface p-4 shadow-card transition hover:border-brand/40 sm:p-5', next.state === 'SOON' ? 'border-notice/40' : 'border-line', className)}>
      <span className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-tint text-brand"><CalendarDays className="size-5" aria-hidden /></span>
        <span className="min-w-0 flex-1"><span className="block text-sm text-muted">{t('agenda.next')}</span><span className="block text-lg leading-tight font-bold tracking-tight">{formatDay(next.day)}</span></span>
        <DateBadge date={next} /><ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
      </span>
      <span className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3">
        {parts.map(([key, c]) => <span key={key} className="min-w-0"><span className="block font-bold">{c.count === 0 ? '–' : `${c.done} / ${c.count}`}</span><span className="block text-[0.8125rem] leading-tight text-muted">{t(`agenda.short.${key}`)}</span></span>)}
      </span>
    </Link>
  )
}
