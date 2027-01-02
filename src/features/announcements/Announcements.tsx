import { HandCoins, Megaphone, PiggyBank, Plus, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Empty, ErrorNote, Field, Input, Loaded, More, PageTitle, Section, Segmented, Select, Sheet } from '../../components/ui'
import { send, useApi, useHistory } from '../../lib/api'
import { addDaysTo, formatDay, localDay } from '../../lib/format'
import type { Announcement, AnnouncementKind, DateHead } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { useMe } from '../../stores/session'
import { AnnouncementCard } from './AnnouncementCard'

interface Draft { kind: AnnouncementKind; dateId?: string }

/** What everyone reads. Staff publish here, and the app proposes what is worth saying. */
export function Announcements() {
  const { t } = useTranslation()
  const { user } = useMe()
  const staff = user.role !== 'PARTNER'
  const query = useHistory<Announcement>('/announcements', { limit: 10 })
  const [draft, setDraft] = useState<Draft | null>(null)
  const [removing, setRemoving] = useState<Announcement | null>(null)
  const { run, busy, error, clear } = useAction()
  const close = () => { setRemoving(null); clear() }
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={t('news.page')} back="/" action={staff && <Button icon={Plus} className="px-4" onClick={() => setDraft({ kind: 'GENERAL' })}>{t('news.new')}</Button>} />
      {staff && query.data && <Ideas known={query.data} onPick={setDraft} />}
      <Loaded query={query}>
        {(items) => items.length === 0 ? <Empty icon={Megaphone} title={t('news.none')} hint={t(staff ? 'news.noneStaff' : 'news.noneMember')} /> : (
          <><ul className="space-y-5">{items.map((a) => <li key={a.id}><AnnouncementCard item={a} footer={a.canWithdraw && <button type="button" className="text-sm font-semibold text-danger hover:underline" onClick={() => setRemoving(a)}>{t('news.withdraw')}</button>} /></li>)}</ul><More query={query} /></>
        )}
      </Loaded>
      {draft && <Composer start={draft} onClose={() => setDraft(null)} />}
      {removing && (
        <Sheet title={t('news.withdrawTitle')} onClose={close} locked={busy}>
          <p className="text-[0.9375rem] text-muted">{t('news.withdrawHint')}</p>
          {error ? <div className="mt-4"><ErrorNote error={error} /></div> : null}
          <Button variant="danger" className="mt-5 w-full" busy={busy} onClick={() => void run('post', `/announcements/${removing.id}/withdraw`, {}, t('news.withdrawn')).then((ok) => ok && close())}>{t('news.withdraw')}</Button>
        </Sheet>
      )}
    </div>
  )
}

/** Dates around today, for the list of choices and for the proposals. */
function useDates() {
  const today = localDay()
  return useApi<{ items: DateHead[] }>('/agenda', { from: addDaysTo(today, -45), to: addDaysTo(today, 200) })
}

/** What the books suggest announcing now: the people chosen for the next date, and what the last one brought in. */
function Ideas({ known, onPick }: { known: Announcement[]; onPick: (d: Draft) => void }) {
  const { t } = useTranslation()
  const { data } = useDates()
  const said = (kind: AnnouncementKind, d: DateHead) => known.some((a) => a.kind === kind && a.date?.day === d.day)
  const next = data?.items.find((d) => d.daysLeft >= 0 && d.receiverCount > 0)
  const last = data?.items.filter((d) => d.daysLeft <= 0).at(-1)
  const ideas = [
    next && !said('RECEIVERS', next) && { kind: 'RECEIVERS' as const, d: next, icon: HandCoins },
    last && !said('RECEIVED', last) && { kind: 'RECEIVED' as const, d: last, icon: PiggyBank },
  ].filter((x) => x !== false && x !== undefined)
  if (!ideas.length) return null
  return (
    <Section title={t('news.ideas')} className="mb-8">
      <ul className="grid gap-3 sm:grid-cols-2">
        {ideas.map(({ kind, d, icon: Icon }) => (
          <li key={kind}><button type="button" onClick={() => onPick({ kind, dateId: d.id })} className="flex h-full w-full items-center gap-3 rounded-3xl border border-dashed border-brand/40 bg-tint/50 p-4 text-left transition hover:bg-tint">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-surface text-brand"><Icon className="size-5" aria-hidden /></span><span className="font-semibold">{t(`news.title${kind}`, { date: formatDay(d.day) })}</span>
          </button></li>
        ))}
      </ul>
    </Section>
  )
}

const KINDS: AnnouncementKind[] = ['RECEIVERS', 'RECEIVED', 'GENERAL']
function Composer({ start, onClose }: { start: Draft; onClose: () => void }) {
  const { t } = useTranslation()
  const dates = useDates()
  const [kind, setKind] = useState(start.kind)
  const [dateId, setDateId] = useState(start.dateId ?? '')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [preview, setPreview] = useState<{ key: string; data?: Parameters<typeof AnnouncementCard>[0]['item']; error?: unknown } | null>(null)
  const { run, busy, error } = useAction()
  const general = kind === 'GENERAL'
  const choices = (dates.data?.items ?? []).filter((d) => kind !== 'RECEIVERS' || (d.receiverCount > 0 && d.daysLeft >= 0))
  const chosen = choices.some((d) => d.id === dateId) ? dateId : ''
  const ready = general ? title.trim().length > 0 : Boolean(chosen)
  const body = { kind, ...(general ? {} : { dateId: chosen }), ...(title.trim() ? { title: title.trim() } : {}), ...(message.trim() ? { message: message.trim() } : {}) }
  const key = ready ? JSON.stringify(body) : ''
  useEffect(() => {
    if (!key) return
    let stale = false
    const wanted = JSON.parse(key) as { kind: AnnouncementKind }
    const timer = setTimeout(() => {
      send<object>('post', '/announcements/preview', wanted)
        .then((data) => !stale && setPreview({ key, data: { ...data, kind: wanted.kind } as never }))
        .catch((cause: unknown) => !stale && setPreview({ key, error: cause }))
    }, 400)
    return () => { stale = true; clearTimeout(timer) }
  }, [key])
  const shown = ready ? preview : null
  return (
    <Sheet title={t('news.new')} onClose={onClose} locked={busy}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void run('post', '/announcements', body, t('news.published')).then((ok) => ok && onClose()) }}>
        <Segmented label={t('news.about')} value={kind} onChange={setKind} options={KINDS.map((k) => ({ value: k, label: t(`news.kind.${k}`) }))} />
        {!general && (
          <Select label={t('news.date')} value={chosen} hint={choices.length === 0 && dates.data ? t(kind === 'RECEIVERS' ? 'news.noList' : 'agenda.none') : undefined} onChange={(e) => setDateId(e.target.value)}>
            <option value="">{t('news.chooseDate')}</option>{choices.map((d) => <option key={d.id} value={d.id}>{formatDay(d.day)}</option>)}
          </Select>
        )}
        <Input label={general ? t('news.heading') : `${t('news.heading')} (${t('common.optional')})`} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        <Field label={`${t('news.message')} (${t('common.optional')})`}>{(a11y) => <textarea {...a11y} rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-base outline-none transition focus:border-brand focus:ring-3 focus:ring-brand/15" />}</Field>
        {shown?.data && <div><p className="mb-2 text-sm font-medium">{t('news.preview')}</p><AnnouncementCard item={shown.data} /></div>}
        {shown?.error ? <ErrorNote error={shown.error} /> : null}
        {!general && <p className="flex gap-2.5 rounded-2xl bg-sunken px-4 py-3 text-sm text-muted"><ShieldCheck className="size-5 shrink-0 text-positive" aria-hidden />{t('news.privacy')}</p>}
        {error ? <ErrorNote error={error} /> : null}
        <Button type="submit" className="w-full" icon={Megaphone} busy={busy} disabled={!ready || Boolean(shown?.error)}>{t('news.publish')}</Button>
      </form>
    </Sheet>
  )
}
