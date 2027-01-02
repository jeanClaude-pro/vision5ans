import { Bell } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { queryClient, send, useApi, useHistory } from '../lib/api'
import { formatDateTime, formatDay, formatMoney } from '../lib/format'
import type { Currency } from '../lib/types'
import { useMe } from '../stores/session'
import { Empty, Loaded, More, Sheet } from './ui'
import { cx } from '../lib/cx'
import { personalBase } from '../lib/workspace'

interface Item { id: string; type: string; params: Record<string, string>; read: boolean; createdAt: string }

export function Notifications() {
  const { t } = useTranslation()
  const { user } = useMe()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const query = useApi<{ unread: number; items: Item[]; next: string | null }>('/notifications', { limit: 30 })
  const older = useHistory<Item>(open && query.data?.next ? '/notifications' : null, { limit: 30 })
  const unread = query.data?.unread ?? 0

  const close = () => {
    setOpen(false)
    if (unread) void send('post', '/notifications/read').then(() => queryClient.invalidateQueries({ queryKey: [user.id, '/notifications'] })).catch(() => undefined)
  }
  // About the reader's own money: for staff this lives in their personal space (/me).
  const mine = (n: Item) => !['LOAN_SUBMITTED', 'LOAN_READY', 'REQUEST_SUBMITTED', 'ACCOUNT_REQUESTED'].includes(n.type) && !n.params.staff
  const target = (n: Item) => {
    const base = mine(n) ? personalBase(user.role) : ''
    if (n.type === 'CHANGE_ALERT') return '/control'
    if (n.type === 'ANNOUNCEMENT') return '/announcements'
    if (n.type === 'CASH_GAP') return '/cash'
    if (n.type === 'DATE_STAFF') return `/dates/${n.params.dateId}`
    if (n.type === 'DATE_REMINDER') return user.role === 'ADMIN' ? '/me/fiche' : base || '/'
    if (n.params.challengeId) return n.params.staff ? '/' : base || '/'
    // A member sees the result in their record; staff open the record or the file itself.
    if (n.type.startsWith('HISTORY_')) return n.params.member ? `${base}/fiche` : n.params.importId ? `/history/import/${n.params.importId}` : `/history/${n.params.recordId}`
    if (n.params.userId) return `/people/${n.params.userId}`
    if (n.params.loanId) return `${base}/loans/${n.params.loanId}`
    if (n.params.requestId) return '/requests'
    return n.params.operationId ? (user.role === 'ADMIN' ? '/me/fiche' : `${base}/activity`) : null
  }
  const text = (n: Item) => {
    const { amount, currency, dueOn } = n.params
    if (n.type === 'DATE_REMINDER' || n.type === 'DATE_STAFF') {
      const p = n.params as unknown as Record<'contribute' | 'repay' | 'receive' | 'interest', string | null> & { day: string; today: boolean; free: boolean; ask: boolean; contributions: number; repayments: number; receivers: number }
      const money = (v: string) => formatMoney(v, 'USD')
      // Built from short sentences: only what concerns this person.
      return [
        t(p.today ? 'agenda.say.today' : 'agenda.say.soon', { date: formatDay(p.day) }),
        ...(n.type === 'DATE_STAFF' ? [t('agenda.say.staff', { contributions: p.contributions, repayments: p.repayments, receivers: p.receivers })] : [
          p.contribute && t('agenda.say.contribute', { amount: money(p.contribute) }), p.free && t('agenda.say.free'), p.repay && t('agenda.say.repay', { amount: money(p.repay) }),
          p.receive && t(p.ask ? 'agenda.say.ask' : 'agenda.say.receive', { amount: money(p.receive) }), p.receive && !p.ask && p.interest && t('agenda.say.interest', { amount: money(p.interest) }),
        ]),
      ].filter(Boolean).join(' ')
    }
    if (n.type === 'ANNOUNCEMENT') {
      const { kind, title, day } = n.params as { kind: 'RECEIVERS' | 'RECEIVED' | 'GENERAL'; title: string | null; day: string | null }
      return t('news.told', { title: title ?? (day && kind !== 'GENERAL' ? t(`news.title${kind}`, { date: formatDay(day) }) : '') })
    }
    const days = (n.params as unknown as { days?: string[] }).days
    if (days?.length && (n.type === 'LOAN_DATES' || n.type === 'LOAN_APPROVED')) {
      return t(`notifications.${n.type === 'LOAN_DATES' ? 'LOAN_DATES' : 'LOAN_APPROVED_DATES'}`, { amount: formatMoney(amount!, 'USD'), days: days.map(formatDay).join(', ') })
    }
    return t(`notifications.${n.type}` as 'notifications.title', {
      ...n.params,
      ...(amount && currency ? { amount: formatMoney(amount, currency as Currency) } : {}),
      ...(dueOn ? { dueOn: formatDay(dueOn) } : {}),
      ...(n.params.after ? { after: t(`role.${n.params.after}` as 'role.PARTNER') } : {}),
      ...(n.type === 'CHANGE_ALERT' ? { action: t(`audit.${n.params.action}` as 'audit.ROLE_CHANGED'), reference: n.params.reference ? ` · ${n.params.reference}` : '' } : {}),
    })
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`${t('notifications.title')}${unread ? ` (${unread})` : ''}`} className="relative grid size-11 place-items-center rounded-full hover:bg-sunken">
        <Bell className="size-5" aria-hidden />
        {unread > 0 && <span className="absolute top-1 right-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-danger px-1 text-[0.6875rem] leading-none font-bold text-surface">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <Sheet title={t('notifications.title')} onClose={close}>
          <Loaded query={query}>
            {({ items }) => items.length === 0 ? <Empty icon={Bell} title={t('notifications.empty')} /> : (<>
              <ul className="-mx-2 space-y-1">
                {(older.data ?? items).map((n) => {
                  const to = target(n)
                  return (
                    <li key={n.id}>
                      <button type="button" disabled={!to} onClick={() => { close(); if (to) void navigate(to) }} className={cx('w-full rounded-2xl px-3 py-3 text-left', !n.read && 'bg-tint', to && 'hover:bg-sunken')}>
                        <span className="block text-[0.9375rem]">{text(n)}</span>
                        <span className="mt-0.5 block text-[0.8125rem] text-muted">{formatDateTime(n.createdAt)}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              <More query={older} />
            </>)}
          </Loaded>
        </Sheet>
      )}
    </>
  )
}
