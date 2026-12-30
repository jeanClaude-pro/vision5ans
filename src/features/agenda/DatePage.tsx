import { Check, HandCoins, Pencil, PiggyBank, Trash2, Undo2, UserPlus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { Button, Card, Empty, ErrorNote, IconButton, Input, Loaded, PageTitle, Rows, Segmented, Select, Sheet } from '../../components/ui'
import { useApi } from '../../lib/api'
import { formatDay, formatMoney, isZero, parseAmount } from '../../lib/format'
import type { DateDetail, Person } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { useMe } from '../../stores/session'
import { DateSheet } from './Agenda'
import { DateBadge, ReceiverBadge } from './shared'

type Tab = 'contributions' | 'repayments' | 'receivers'
const money = (v: string) => formatMoney(v, 'USD')

/** One date: who has contributed, who repays, who receives. Read from the operations; nothing is typed here. */
export function DatePage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const { user } = useMe()
  const boss = user.role === 'SUPERADMIN'
  const query = useApi<DateDetail>(`/agenda/${id}`)
  const [tab, setTab] = useState<Tab>('contributions')
  const [sheet, setSheet] = useState<'CHANGE' | 'LIST' | 'CANCEL' | null>(null)
  const { run, busy, error, clear } = useAction()
  const close = () => { setSheet(null); clear() }
  return (
    <div className="mx-auto max-w-3xl">
      <Loaded query={query}>
        {(d) => {
          const open = d.state === 'PLANNED' || d.state === 'SOON'
          // An admin goes straight to the counter page of the person; a superadmin to their record.
          const to = (p: Person | null) => (p ? (boss ? `/fiche/${p.id}` : `/collect/${p.id}`) : '#')
          return (
            <>
              <PageTitle title={formatDay(d.day)} back="/dates" action={<DateBadge date={d} />} />
              {d.note && <p className="-mt-3 mb-5 text-[0.9375rem] text-muted">{d.note}</p>}
              <Card className="mb-5 py-2">
                <Rows rows={[
                  [t('agenda.asked'), d.contribution ? money(d.contribution) : t('agenda.free')],
                  [t('agenda.receivedSoFar'), <>{money(d.contributions.received)}<span className="block text-[0.8125rem] font-normal text-muted">{t('agenda.doneOf', { done: d.contributions.done, count: d.contributions.count })}</span></>],
                  d.contributions.missing !== null && !isZero(d.contributions.missing) && [t('agenda.stillMissing'), money(d.contributions.missing)],
                  d.repayments.count > 0 && [t('agenda.toRepay'), money(d.repayments.missing)],
                  d.receivers.count > 0 && [t('agenda.toHandOver'), money(d.receivers.toHandOver)],
                  d.available !== null && d.receivers.count > 0 && [t('review.available'), <span key="a" className={Number(d.available) < Number(d.receivers.toHandOver) ? 'text-danger' : 'text-positive'}>{money(d.available)}</span>],
                  open && [t('agenda.remindersOn'), formatDay(d.remindOn)],
                ]} />
              </Card>
              {boss && open && (
                <div className="mb-6 flex flex-wrap gap-3">
                  <Button icon={UserPlus} onClick={() => setSheet('LIST')}>{t(d.receivers.count ? 'agenda.editList' : 'agenda.makeList')}</Button>
                  <Button variant="secondary" icon={Pencil} onClick={() => setSheet('CHANGE')}>{t('agenda.change')}</Button>
                  <Button variant="quiet" onClick={() => setSheet('CANCEL')}>{t('agenda.cancel')}</Button>
                </div>
              )}
              <div className="mb-4"><Segmented showLabel={false} label={formatDay(d.day)} value={tab} onChange={setTab} options={(['contributions', 'repayments', 'receivers'] as const).map((k) => ({ value: k, label: t(`agenda.tab.${k}`) }))} /></div>

              {tab === 'contributions' && (d.contributions.items.length === 0 ? <Empty icon={PiggyBank} title={t('agenda.nobody')} /> : (
                <List>{[...d.contributions.items].sort((a, b) => Number(done(a)) - Number(done(b))).map((c) => (
                  <Line key={c.member.id} to={to(c.member)} name={c.member.fullName} note={c.member.reference}
                    value={done(c) ? <span className="flex items-center gap-1 text-positive"><Check className="size-4" aria-hidden />{money(c.paid)}</span> : c.missing ? t('agenda.missing', { amount: money(c.missing) }) : t('agenda.notYet')}
                    under={!done(c) && !isZero(c.paid) ? t('agenda.my.already', { amount: money(c.paid) }) : undefined} />
                ))}</List>
              ))}
              {tab === 'repayments' && (d.repayments.items.length === 0 ? <Empty icon={Undo2} title={t('agenda.noRepayment')} /> : (
                <List>{d.repayments.items.map((r) => (
                  <Line key={r.loan.id} to={to(r.member)} name={r.member?.fullName ?? '–'} note={`${r.loan.reference}${r.dueOn ? ` · ${t('loan.dueOn', { date: formatDay(r.dueOn) })}` : ''}`}
                    value={r.done ? <span className="flex items-center gap-1 text-positive"><Check className="size-4" aria-hidden />{t('loan.stage.REPAID')}</span> : <span className={r.overdue ? 'text-danger' : undefined}>{money(r.amount)}</span>} />
                ))}</List>
              ))}
              {tab === 'receivers' && (d.receivers.items.length === 0 ? <Empty icon={HandCoins} title={t('agenda.emptyList')} hint={t(boss ? 'agenda.emptyListBoss' : 'agenda.emptyListAdmin')} /> : (
                <>
                  <List>{d.receivers.items.map((r) => (
                    <Line key={r.member?.id} to={r.loan && r.state !== 'RECEIVED' ? `/loans/${r.loan.id}` : to(r.member)} name={r.member?.fullName ?? '–'} note={r.interest && r.state !== 'RECEIVED' ? t('agenda.withInterest', { amount: money(r.interest) }) : r.member?.reference} value={money(r.loan?.amount ?? r.amount)} under={<ReceiverBadge state={r.state} />} />
                  ))}</List>
                  <p className="mt-3 text-sm text-muted">{t('agenda.listHint')}</p>
                </>
              ))}

              {sheet === 'CHANGE' && <DateSheet day={d.day} date={d} onClose={close} />}
              {sheet === 'LIST' && <ListSheet date={d} onClose={close} />}
              {sheet === 'CANCEL' && (
                <Sheet title={t('agenda.cancelTitle')} onClose={close} locked={busy}>
                  <p className="text-[0.9375rem] text-muted">{t('agenda.cancelHint')}</p>
                  {error ? <div className="mt-4"><ErrorNote error={error} /></div> : null}
                  <Button variant="danger" className="mt-5 w-full" busy={busy} onClick={() => void run('post', `/agenda/${d.id}/cancel`, {}, t('agenda.cancelled')).then((ok) => ok && close())}>{t('agenda.cancel')}</Button>
                </Sheet>
              )}
            </>
          )
        }}
      </Loaded>
    </div>
  )
}
const done = (c: { paid: string; missing: string | null }) => (c.missing !== null ? isZero(c.missing) : !isZero(c.paid))
const List = ({ children }: { children: ReactNode }) => <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-card">{children}</ul>
const Line = ({ to, name, note, value, under }: { to: string; name: string; note?: string | undefined; value: ReactNode; under?: ReactNode }) => (
  <li>
    <Link to={to} className="flex items-center gap-3 px-4 py-3.5 hover:bg-sunken/60 focus-visible:-outline-offset-2">
      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{name}</span><span className="block text-[0.8125rem] text-muted">{note}</span></span>
      <span className="flex shrink-0 flex-col items-end gap-1 text-right text-[0.9375rem] font-semibold">{value}{under && <span className="text-[0.8125rem] font-normal text-muted">{under}</span>}</span>
    </Link>
  </li>
)

/** The people who should receive money that day. Saving replaces the whole list. */
function ListSheet({ date, onClose }: { date: DateDetail; onClose: () => void }) {
  const { t } = useTranslation()
  const members = useApi<{ items: (Person & { hasLoan: boolean })[] }>('/agenda/members')
  const [rows, setRows] = useState(date.receivers.items.filter((r) => r.member).map((r) => ({ member: r.member!, amount: r.amount, locked: r.state === 'RECEIVED' })))
  const [adding, setAdding] = useState('')
  const [amount, setAmount] = useState('')
  const { run, busy, error } = useAction()
  const left = members.data?.items.filter((m) => !rows.some((r) => r.member.id === m.id)) ?? []
  const chosen = left.find((m) => m.id === adding)
  const value = parseAmount(amount, 'USD')
  const valid = rows.every((r) => parseAmount(r.amount, 'USD'))
  const add = () => {
    if (!chosen || !value) return
    setRows([...rows, { member: chosen, amount: value, locked: false }])
    setAdding('')
    setAmount('')
  }
  return (
    <Sheet title={t('agenda.listTitle')} onClose={onClose} locked={busy}>
      <div className="space-y-5">
        <p className="text-[0.9375rem] text-muted">{t('agenda.listIntro', { date: formatDay(date.day) })}</p>
        {rows.length > 0 && (
          <ul className="space-y-3">
            {rows.map((r) => (
              <li key={r.member.id} className="grid grid-cols-[1fr_7rem_auto] items-end gap-2">
                <span className="min-w-0 pb-3"><span className="block truncate font-medium">{r.member.fullName}</span><span className="block text-[0.8125rem] text-muted">{r.member.reference}</span></span>
                <Input label={t('common.amount')} aria-label={`${t('common.amount')}, ${r.member.fullName}`} inputMode="decimal" disabled={r.locked} value={r.amount} onChange={(e) => setRows(rows.map((x) => (x.member.id === r.member.id ? { ...x, amount: e.target.value } : x)))} />
                <IconButton label={t('agenda.remove', { name: r.member.fullName })} icon={Trash2} className="mb-0.5 text-danger" disabled={r.locked} onClick={() => setRows(rows.filter((x) => x.member.id !== r.member.id))} />
              </li>
            ))}
          </ul>
        )}
        <div className="space-y-3 rounded-2xl bg-sunken p-3">
          <Select label={t('agenda.addPerson')} value={adding} onChange={(e) => setAdding(e.target.value)}><option value="">{t('agenda.choosePerson')}</option>{left.map((m) => <option key={m.id} value={m.id}>{m.fullName} · {m.reference}</option>)}</Select>
          {chosen?.hasLoan && <p className="text-sm font-medium text-notice">{t('agenda.hasLoanWarning')}</p>}
          <div className="grid grid-cols-[1fr_auto] items-end gap-3"><Input label={t('agenda.amountToReceive')} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /><Button variant="secondary" disabled={!chosen || !value} onClick={add}>{t('agenda.add')}</Button></div>
        </div>
        {error ? <ErrorNote error={error} /> : null}
        <Button className="w-full" busy={busy} disabled={!valid || Boolean(chosen && value)} onClick={() => void run('put', `/agenda/${date.id}/receivers`, { items: rows.map((r) => ({ memberId: r.member.id, amount: parseAmount(r.amount, 'USD') })) }, t('common.saved')).then((ok) => ok && onClose())}>{t('common.save')}</Button>
      </div>
    </Sheet>
  )
}
