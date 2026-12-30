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
