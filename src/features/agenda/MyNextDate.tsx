import { CalendarDays, CircleCheck, HandCoins, PiggyBank, Undo2, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ButtonLink, Button } from '../../components/ui'
import { useApi } from '../../lib/api'
import { cx } from '../../lib/cx'
import { formatDay, formatMoney, isZero } from '../../lib/format'
import type { MyDate } from '../../lib/types'
import { usePersonalPath } from '../../lib/workspace'
import { DateBadge } from './shared'

/** What the reader has to do before the next date, one line each, with the button that does it. */
export function MyNextDate({ onContribute, onRepay }: { onContribute: () => void; onRepay: () => void }) {
  const { t } = useTranslation()
  const personal = usePersonalPath()
  const { data } = useApi<{ next: MyDate | null }>('/partner/next-date')
  const next = data?.next
  if (!next) return null
  const money = (v: string) => formatMoney(v, 'USD')
  const paid = next.paid !== null && !isZero(next.paid)
  const contributed = next.missing !== null ? isZero(next.missing) : paid
  const { receive } = next
  const waiting = receive && receive.state !== 'RECEIVED' && receive.state !== 'HAS_LOAN' ? receive : null
  const nothingLeft = contributed && next.repayments.length === 0 && !waiting
  return (
    <section aria-label={t('agenda.next')} className={cx('rounded-3xl border bg-surface p-5 shadow-card', next.state === 'SOON' && !nothingLeft ? 'border-notice/50' : 'border-line')}>
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-tint text-brand"><CalendarDays className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1"><h2 className="text-sm text-muted">{t('agenda.next')}</h2><p className="text-lg leading-tight font-bold tracking-tight">{formatDay(next.day)}</p></div>
        <DateBadge date={next} />
      </div>
      {next.note && <p className="mt-3 text-[0.9375rem] text-muted">{next.note}</p>}
      <ul className="mt-4 space-y-4 border-t border-line pt-4">
        <Task icon={PiggyBank} done={contributed} title={contributed ? t('agenda.my.contributed', { amount: money(next.paid!) }) : next.missing ? t('agenda.my.contribute', { amount: money(next.missing) }) : t('agenda.my.contributeFree')}
          note={!contributed && next.missing && paid ? t('agenda.my.already', { amount: money(next.paid!) }) : undefined}
          action={!contributed && <Button className="px-4" onClick={onContribute}>{t('home.contribute')}</Button>} />
        {next.repayments.map((r) => <Task key={r.loan.id} icon={Undo2} title={t('agenda.my.repay', { amount: money(r.amount) })} note={r.loan.reference} action={<Button className="px-4" onClick={onRepay}>{t('home.repay')}</Button>} />)}
        {receive && receive.state !== 'HAS_LOAN' && (
          <Task icon={HandCoins} done={receive.state === 'RECEIVED'} title={t(receive.state === 'RECEIVED' ? 'agenda.my.received' : 'agenda.my.receive', { amount: money(receive.amount) })}
            note={receive.state === 'RECEIVED' ? undefined : receive.state === 'TO_ASK' ? t('agenda.my.askFirst') : receive.state === 'ASKED' ? t('agenda.my.waitAnswer') : receive.interest ? t('agenda.my.bringInterest', { amount: money(receive.interest) }) : undefined}
            action={receive.state === 'TO_ASK' ? <ButtonLink className="px-4" to={personal(`/loans/new?amount=${receive.amount}`)}>{t('agenda.my.ask')}</ButtonLink> : receive.loanId && receive.state !== 'RECEIVED' ? <ButtonLink variant="secondary" className="px-4" to={personal(`/loans/${receive.loanId}`)}>{t('agenda.my.see')}</ButtonLink> : null} />
        )}
      </ul>
      {nothingLeft && <p className="mt-4 rounded-2xl bg-tint px-4 py-3 text-sm font-medium text-brand">{t('agenda.my.allDone')}</p>}
    </section>
  )
}

const Task = ({ icon: Icon, done, title, note, action }: { icon: LucideIcon; done?: boolean; title: string; note?: string | undefined; action?: ReactNode }) => (
  <li className="flex flex-wrap items-center gap-x-3 gap-y-2">
    {done ? <CircleCheck className="size-6 shrink-0 text-positive" aria-hidden /> : <Icon className="size-6 shrink-0 text-brand" aria-hidden />}
    <span className="min-w-0 flex-1 basis-40"><span className={cx('block', done ? 'text-muted' : 'font-semibold')}>{title}</span>{note && <span className="block text-sm text-muted">{note}</span>}</span>
    {action}
  </li>
)
