import { CalendarPlus, Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ButtonLink, Empty, Loaded } from '../../components/ui'
import { cx } from '../../lib/cx'
import { formatDay, formatMoney, splitInThree } from '../../lib/format'
import type { Money } from '../../lib/types'
import { useMe } from '../../stores/session'
import { NEEDED, type useCalendarDates } from './calendarDates'

/** Choosing the three repayment dates among those of the calendar, with what is due on each. */
export function ThreeDates({ query, chosen, onChange, amount }: { query: ReturnType<typeof useCalendarDates>; chosen: string[]; onChange: (ids: string[]) => void; amount?: Money | null }) {
  const { t } = useTranslation()
  const { user } = useMe()
  return (
    <Loaded query={query}>
      {({ items }) => {
        if (items.length < NEEDED) {
          return <Empty icon={CalendarPlus} title={t('parts.tooFew', { count: items.length })} hint={t(user.role === 'SUPERADMIN' ? 'parts.tooFewBoss' : 'parts.tooFewAdmin')} action={user.role === 'SUPERADMIN' ? <ButtonLink to="/dates">{t('agenda.setFirst')}</ButtonLink> : undefined} />
        }
        const picked = items.filter((d) => chosen.includes(d.id))
        const parts = amount ? splitInThree(amount) : null
        const full = picked.length >= NEEDED
        return (
          <fieldset>
            <legend className="mb-1.5 flex w-full items-baseline justify-between gap-3 text-sm font-medium"><span>{t('parts.choose')}</span><span className={cx('tabular-nums', full ? 'text-positive' : 'text-muted')}>{picked.length} / {NEEDED}</span></legend>
            <ul className="max-h-80 space-y-2 overflow-y-auto pr-0.5">
              {items.map((d) => {
                const rank = picked.findIndex((p) => p.id === d.id)
                const on = rank >= 0
                return (
                  <li key={d.id}>
                    <label className={cx('flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-2 transition has-focus-visible:outline-2 has-focus-visible:outline-brand', on ? 'border-brand bg-tint' : full ? 'border-line opacity-50' : 'border-line hover:border-brand/40')}>
                      <input type="checkbox" className="sr-only" checked={on} disabled={!on && full} onChange={() => onChange(on ? chosen.filter((id) => id !== d.id) : [...chosen, d.id])} />
                      <span className={cx('grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold', on ? 'bg-brand text-on-brand' : 'bg-sunken text-muted')}>{on ? rank + 1 : <Check className="size-4 opacity-0" aria-hidden />}</span>
                      <span className="min-w-0 flex-1 font-medium">{formatDay(d.day)}</span>
                      {on && full && parts && <span className="money font-semibold">{formatMoney(parts[rank]!, 'USD')}</span>}
                    </label>
                  </li>
                )
              })}
            </ul>
          </fieldset>
        )
      }}
    </Loaded>
  )
}
