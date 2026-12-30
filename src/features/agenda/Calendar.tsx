import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { IconButton } from '../../components/ui'
import { cx } from '../../lib/cx'
import { addMonthsTo, formatDay, formatMonthYear, gridOf, localDay, monthOf } from '../../lib/format'

/** One month. Marked days carry a date; the others can be picked when `canPick` says so. */
export function Calendar({ month, onMonth, marked, canPick, onPick }: { month: string; onMonth: (m: string) => void; marked: Set<string>; canPick: (day: string) => boolean; onPick: (day: string) => void }) {
  const { t } = useTranslation()
  const today = localDay()
  const days = gridOf(month)
  return (
    <div className="rounded-3xl border border-line bg-surface p-3 shadow-card sm:p-5">
      <div className="mb-2 flex items-center justify-between">
        <IconButton label={t('agenda.previousMonth')} icon={ChevronLeft} onClick={() => onMonth(addMonthsTo(month, -1))} />
        <p className="font-bold first-letter:uppercase" aria-live="polite">{formatMonthYear(`${month}-15`)}</p>
        <IconButton label={t('agenda.nextMonth')} icon={ChevronRight} onClick={() => onMonth(addMonthsTo(month, 1))} />
      </div>
      <div className="grid grid-cols-7 gap-1 text-center" role="group" aria-label={formatMonthYear(`${month}-15`)}>
        {days.slice(0, 7).map((d) => <span key={d} aria-hidden className="py-1 text-xs font-medium text-muted">{new Intl.DateTimeFormat(document.documentElement.lang || 'fr', { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`))}</span>)}
        {days.map((d) => {
          const mark = marked.has(d)
          const usable = monthOf(d) === month && (mark || canPick(d))
          if (monthOf(d) !== month) return <span key={d} aria-hidden />
          return (
            <button key={d} type="button" disabled={!usable} aria-label={`${formatDay(d)}${mark ? `, ${t('agenda.dateSet')}` : ''}`} aria-current={d === today ? 'date' : undefined} onClick={() => onPick(d)}
              className={cx('grid aspect-square max-h-12 w-full place-items-center rounded-xl text-[0.9375rem] font-medium transition', mark ? 'bg-emerald-deep font-bold text-white hover:brightness-110' : usable ? 'hover:bg-tint hover:text-brand' : 'text-muted/50', d === today && !mark && 'ring-1 ring-brand ring-inset')}>
              {Number(d.slice(8))}
            </button>
          )
        })}
      </div>
    </div>
  )
}
