import { CalendarDays, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { Button, Card, Empty, ErrorNote, Input, Loaded, PageTitle, Section, Select, Sheet } from '../../components/ui'
import { useApi } from '../../lib/api'
import { addDaysTo, addMonthsTo, formatDay, formatMoney, localDay, monthOf, parseAmount } from '../../lib/format'
import type { DateHead, Money } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { useMe } from '../../stores/session'
import { Calendar } from './Calendar'
import { DateBadge } from './shared'

/** The calendar of dates. A superadmin touches a day to set it; an admin reads. */
export function Agenda() {
  const { t } = useTranslation()
  const { user } = useMe()
  const navigate = useNavigate()
  const boss = user.role === 'SUPERADMIN'
  const today = localDay()
  const [month, setMonth] = useState(monthOf(today))
  const [day, setDay] = useState<string | null>(null)
  const shown = useApi<{ items: DateHead[] }>('/agenda', { from: `${month}-01`, to: addDaysTo(`${addMonthsTo(month, 1)}-01`, -1) })
  const coming = useApi<{ items: DateHead[] }>('/agenda', { from: today, to: addDaysTo(today, 1000) })
  const past = useApi<{ items: DateHead[] }>('/agenda', { from: addDaysTo(today, -365), to: addDaysTo(today, -1) })
  const dates = shown.data?.items ?? []
  const pick = (d: string) => {
    const found = dates.find((x) => x.day === d)
    if (found) void navigate(`/dates/${found.id}`)
    else setDay(d)
  }
  return (
    <>
      <PageTitle title={t('agenda.title')} back={boss ? '/more' : '/'} />
      <p className="-mt-3 mb-6 max-w-prose text-[0.9375rem] text-muted">{t(boss ? 'agenda.introBoss' : 'agenda.introAdmin')}</p>
      <div className="grid items-start gap-7 lg:grid-cols-[1.1fr_1fr]">
        <Calendar month={month} onMonth={setMonth} marked={new Set(dates.map((d) => d.day))} canPick={(d) => boss && d >= today && shown.data !== undefined} onPick={pick} />
        <div className="min-w-0 space-y-7">
          <Section title={t('agenda.coming')}>
            <Loaded query={coming}>{({ items }) => items.length === 0 ? <Empty icon={CalendarDays} title={t('agenda.none')} hint={t(boss ? 'agenda.noneBoss' : 'agenda.noneAdmin')} /> : <DateList items={items} />}</Loaded>
          </Section>
          {past.data && past.data.items.length > 0 && <Section title={t('agenda.before')}><DateList items={[...past.data.items].reverse()} /></Section>}
        </div>
      </div>
      {day && <DateSheet day={day} onClose={() => setDay(null)} />}
    </>
  )
}

function DateList({ items }: { items: DateHead[] }) {
  const { t } = useTranslation()
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
      {items.map((d) => (
        <li key={d.id}>
          <Link to={`/dates/${d.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-sunken/60 focus-visible:-outline-offset-2">
            <span className="min-w-0 flex-1"><span className="block font-medium">{formatDay(d.day)}</span>
              <span className="block text-[0.8125rem] text-muted">{d.contribution ? t('agenda.each', { amount: formatMoney(d.contribution, 'USD') }) : t('agenda.free')}{d.receiverCount > 0 && ` · ${t('agenda.toReceive', { count: d.receiverCount })}`}</span></span>
            <DateBadge date={d} /><ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Sets a date, or changes one. The amount starts from the one in the rules. */
export function DateSheet({ day: start, date, onClose }: { day: string; date?: DateHead; onClose: () => void }) {
  const settings = useApi<{ monthlyContribution: { USD: Money | null } }>(date ? null : '/admin/settings')
  // The form waits for the usual amount, so that it never changes under the finger.
  if (!date && settings.data === undefined && !settings.error) return null
  return <DateForm start={start} date={date} usual={date ? date.contribution : settings.data?.monthlyContribution.USD ?? null} onClose={onClose} />
}

function DateForm({ start, date, usual, onClose }: { start: string; date: DateHead | undefined; usual: Money | null; onClose: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [day, setDay] = useState(start)
  const [amount, setAmount] = useState(usual ?? '')
  const [note, setNote] = useState(date?.note ?? '')
  const [repeat, setRepeat] = useState('1')
  const { run, busy, error } = useAction()
  const value = amount.trim() ? parseAmount(amount, 'USD') : null
  const bad = Boolean(amount.trim()) && !value
  const save = async () => {
    const body = { day, contribution: value, ...(note.trim() ? { note: note.trim() } : {}) }
    if (date) return void ((await run('patch', `/agenda/${date.id}`, body, t('common.saved'))) && onClose())
    const done = await run<{ id: string }>('post', '/agenda', { ...body, repeat: Number(repeat) }, t('agenda.saved'))
    if (done) void navigate(`/dates/${done.result.id}`)
  }
  return (
    <Sheet title={t(date ? 'agenda.change' : 'agenda.set')} onClose={onClose} locked={busy}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void save() }}>
        <Input label={t('agenda.day')} type="date" min={localDay()} value={day} onChange={(e) => setDay(e.target.value)} />
        <Input label={t('agenda.amount')} hint={t('agenda.amountHint')} inputMode="decimal" value={amount} error={bad ? t('pay.badAmount') : undefined} onChange={(e) => setAmount(e.target.value)} />
        {!date && <Select label={t('agenda.repeat')} value={repeat} onChange={(e) => setRepeat(e.target.value)}><option value="1">{t('agenda.once')}</option>{[2, 3, 6, 12].map((n) => <option key={n} value={n}>{t('agenda.months', { count: n })}</option>)}</Select>}
        <Input label={`${t('agenda.note')} (${t('common.optional')})`} hint={t('agenda.noteHint')} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        <Card className="bg-tint/60 py-3 text-[0.9375rem]">{day ? t('agenda.reminder', { date: formatDay(addDaysTo(day, -5)) }) : t('agenda.pickDay')}</Card>
        {error ? <ErrorNote error={error} /> : null}
        <Button type="submit" className="w-full" busy={busy} disabled={!day || bad}>{t(date ? 'common.save' : 'agenda.set')}</Button>
      </form>
    </Sheet>
  )
}
