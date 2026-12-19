import { WifiOff } from 'lucide-react'
import * as m from 'motion/react-m'
import { Suspense, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Mark } from '../components/Brand'
import { Notifications } from '../components/Notifications'
import { PullToRefresh } from '../components/PullToRefresh'
import { Skeleton } from '../components/ui'
import { cx } from '../lib/cx'
import { initials } from '../lib/format'
import { useOnline } from '../lib/useOnline'
import { useMe } from '../stores/session'
import { DESKTOP, PHONE } from './nav'

export function OfflineBar() {
  const { t } = useTranslation()
  if (useOnline()) return null
  return (
    <p role="status" className="flex items-center justify-center gap-2 bg-notice-tint px-4 py-2 text-center text-sm font-medium text-notice">
      <WifiOff className="size-4 shrink-0" aria-hidden />
      {t('net.offline')}
    </p>
  )
}

export function AppLayout() {
  const { t } = useTranslation()
  const { user, organisation } = useMe()
  const { pathname } = useLocation()
  useEffect(() => {
    // Braces matter: recent browsers return a promise here, which React would take for a cleanup.
    void window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-line bg-surface p-4 lg:flex">
        <Link to="/" className="mb-7 flex items-center gap-3 px-2 pt-2">
          <Mark className="size-9" />
          <span className="truncate text-lg font-bold tracking-tight">{organisation}</span>
        </Link>
        <nav className="flex-1 space-y-1 overflow-y-auto">
          {DESKTOP[user.role].map(({ to, key, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cx('flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.9375rem] font-medium transition', isActive ? 'bg-tint text-brand' : 'text-muted hover:bg-sunken hover:text-ink')}>
              <Icon className="size-5" aria-hidden />
              {t(`nav.${key}`)}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-line px-2 pt-4 text-sm">
          <p className="truncate font-semibold">{user.fullName}</p>
          <p className="text-muted">{t(`role.${user.role}`)}</p>
        </div>
      </aside>

      <div className="sticky top-0 z-20 bg-ground/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
        <OfflineBar />
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:justify-end lg:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-2.5 lg:hidden">
            <Mark className="size-8 shrink-0" />
            <span className="truncate font-bold tracking-tight">{organisation}</span>
          </Link>
          <div className="flex items-center gap-1">
            <Notifications />
            <Link to="/profile" aria-label={t('nav.profile')} className="grid size-11 place-items-center rounded-full">
              <span className="grid size-9 place-items-center rounded-full bg-emerald-deep text-xs font-bold text-white">{initials(user.fullName)}</span>
            </Link>
          </div>
        </div>
      </div>

      <PullToRefresh />
      <main className="mx-auto max-w-6xl px-4 pt-2 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:pb-12">
        <Suspense fallback={<div className="space-y-4"><Skeleton className="h-40" /><Skeleton className="h-24" /></div>}>
          <Outlet />
        </Suspense>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="mx-auto flex max-w-lg">
          {PHONE[user.role].map(({ to, key, icon: Icon }) => (
            <li key={to} className="min-w-0 flex-1">
              <NavLink to={to} end={to === '/'} className={({ isActive }) => cx('flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium transition active:scale-95', isActive ? 'text-brand' : 'text-muted')}>
                {({ isActive }) => (
                  <>
                    <span className="relative grid h-7 w-12 place-items-center">
                      {isActive && <m.span layoutId="nav" transition={{ type: 'spring', stiffness: 500, damping: 38 }} className="absolute inset-0 rounded-full bg-tint" />}
                      <Icon className="relative size-5" aria-hidden />
                    </span>
                    <span className="max-w-full truncate px-0.5">{t(`nav.${key}`)}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
