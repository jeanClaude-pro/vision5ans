import { ArrowLeftRight, Briefcase, LogOut, Megaphone, Wallet, WifiOff } from 'lucide-react'
import * as m from 'motion/react-m'
import { Suspense, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Mark } from '../components/Brand'
import { CompactLanguageSwitch } from '../components/LanguageSwitch'
import { Notifications } from '../components/Notifications'
import { PullToRefresh } from '../components/PullToRefresh'
import { Button, Skeleton } from '../components/ui'
import { logout } from '../lib/api'
import { cx } from '../lib/cx'
import { initials } from '../lib/format'
import { useOnline } from '../lib/useOnline'
import { useMe } from '../stores/session'
import { useInPersonalSpace } from '../lib/workspace'
import { DESKTOP, PERSONAL, PHONE } from './nav'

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
  // Superadmins switch between their own money (/me) and the management of everyone else's. Admins only
  // work at the counter: they have no space of their own.
  const staff = user.role === 'SUPERADMIN'
  const inPersonal = useInPersonalSpace()
  const personal = staff && inPersonal
  const phone = personal ? PERSONAL : PHONE[user.role]
  const desktop = personal ? PERSONAL.filter((i) => i.key !== 'manage') : DESKTOP[user.role]
  const switchTo = personal ? { to: '/', label: t('nav.manage') } : { to: '/me', label: t('nav.mySpace') }
  useEffect(() => {
    // Braces matter: recent browsers return a promise here, which React would take for a cleanup.
    void window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="app-shell min-h-dvh lg:pl-72">
      <aside className="app-sidebar fixed inset-y-0 left-0 z-30 hidden w-72 flex-col border-r border-line/80 bg-surface/90 p-5 backdrop-blur-xl lg:flex">
        <Link to="/" className="mb-8 flex items-center gap-3 rounded-2xl px-2 py-1.5">
          <Mark className="size-10 shrink-0 shadow-sm" />
          <span className="truncate text-lg font-extrabold tracking-tight">{organisation}</span>
        </Link>
        {staff && (
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-sunken p-1 text-sm font-semibold" role="group" aria-label={t('nav.workspace')}>
            <Link to="/me" aria-current={personal ? 'page' : undefined} className={cx('grid min-h-10 place-items-center rounded-xl px-2 text-center transition', personal ? 'bg-surface text-brand shadow-sm' : 'text-muted hover:text-ink')}>{t('nav.mySpace')}</Link>
            <Link to="/" aria-current={personal ? undefined : 'page'} className={cx('grid min-h-10 place-items-center rounded-xl px-2 text-center transition', personal ? 'text-muted hover:text-ink' : 'bg-surface text-brand shadow-sm')}>{t('nav.manage')}</Link>
          </div>
        )}
        <nav className="flex-1 space-y-1 overflow-y-auto">
          {desktop.map(({ to, key, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/' || to === '/me'} className={({ isActive }) => cx('group flex min-h-12 items-center gap-3 rounded-2xl px-3.5 text-[0.9375rem] font-semibold transition', isActive ? 'bg-tint text-brand shadow-sm' : 'text-muted hover:bg-sunken hover:text-ink')}>
              <Icon className="size-5" aria-hidden />
              {t(`nav.${key}`)}
            </NavLink>
          ))}
        </nav>
        <div className="mt-4 rounded-2xl border border-line/80 bg-ground/70 p-3">
          <Link to="/profile" className="flex min-w-0 items-center gap-3 rounded-xl p-1 hover:text-brand">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-deep text-xs font-bold text-white">{initials(user.fullName)}</span>
            <span className="min-w-0 flex-1 text-sm"><span className="block truncate font-semibold">{user.fullName}</span><span className="block text-muted">{t(`role.${user.role}`)}</span></span>
          </Link>
          <Button variant="quiet" icon={LogOut} className="mt-2 min-h-10 w-full justify-start rounded-xl px-3 text-danger hover:bg-danger-tint" onClick={() => void logout().catch(() => undefined)}>{t('profile.logout')}</Button>
        </div>
      </aside>

      <div className="app-topbar sticky top-0 z-20 border-b border-line/50 bg-ground/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <OfflineBar />
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:h-[4.5rem] sm:px-6 lg:justify-end lg:px-8 xl:px-10">
          <Link to="/" className="flex min-w-0 items-center gap-2.5 lg:hidden">
            <Mark className="size-9 shrink-0 shadow-sm" />
            <span className={cx('truncate font-extrabold tracking-tight', staff ? 'max-sm:sr-only' : 'max-[400px]:text-sm')}>{organisation}</span>
          </Link>
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
            {staff && (
              <Link to={switchTo.to} className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-brand hover:bg-sunken lg:hidden">
                <ArrowLeftRight className="size-4" aria-hidden /><span className="max-[360px]:sr-only">{switchTo.label}</span>
              </Link>
            )}
            <CompactLanguageSwitch />
            <Link to="/announcements" aria-label={t('nav.announcements')} title={t('nav.announcements')} className="grid size-11 place-items-center rounded-full hover:bg-sunken lg:hidden"><Megaphone className="size-5" aria-hidden /></Link>
            <Notifications />
            <Link to="/profile" aria-label={t('nav.profile')} className="grid size-11 place-items-center rounded-full">
              <span className="grid size-9 place-items-center rounded-full bg-emerald-deep text-xs font-bold text-white">{initials(user.fullName)}</span>
            </Link>
          </div>
        </div>
      </div>

      <PullToRefresh />
      <main className="app-main mx-auto max-w-7xl px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-6 lg:px-8 lg:pt-7 lg:pb-14 xl:px-10">
        {staff && <WorkspaceBanner personal={personal} />}
        <Suspense fallback={<div className="space-y-4"><Skeleton className="h-40" /><Skeleton className="h-24" /></div>}>
          <Outlet />
        </Suspense>
      </main>

      <nav className="app-bottom-nav fixed inset-x-0 bottom-0 z-20 border-t border-line/80 bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_35px_-24px_rgba(6,78,59,0.35)] backdrop-blur-xl lg:hidden">
        <ul className="mx-auto flex max-w-lg">
          {phone.map(({ to, key, icon: Icon }) => (
            <li key={to} className="min-w-0 flex-1">
              <NavLink to={to} end={to === '/' || to === '/me'} className={({ isActive }) => cx('flex h-[4.15rem] flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold transition active:scale-95', isActive ? 'text-brand' : 'text-muted')}>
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

/**
 * Staff always know whose money they are looking at: their own (Mon espace) or everyone's (Gestion).
 * Told in words and an icon, not by colour alone, with the way to the other space.
 */
export function WorkspaceBanner({ personal }: { personal: boolean }) {
  const { t } = useTranslation()
  const Icon = personal ? Wallet : Briefcase
  return (
    <div role="status" aria-live="polite" className={cx('mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border px-4 py-3 text-sm', personal ? 'border-brand/25 bg-tint text-brand' : 'border-notice/30 bg-notice-tint text-notice')}>
      <Icon className="size-5 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1 basis-52 font-semibold">{t(personal ? 'workspace.personal' : 'workspace.manage')}</p>
      <Link to={personal ? '/' : '/me'} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2 font-semibold underline underline-offset-4 hover:bg-white/40">
        <ArrowLeftRight className="size-4" aria-hidden />{t(personal ? 'workspace.toManage' : 'workspace.toPersonal')}
      </Link>
    </div>
  )
}
