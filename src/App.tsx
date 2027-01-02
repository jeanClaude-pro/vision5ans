import { QueryClientProvider } from '@tanstack/react-query'
import { LazyMotion, MotionConfig } from 'motion/react'
import { ChevronRight } from 'lucide-react'
import { lazy, Suspense, useEffect, useState, type ComponentType, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Login } from './features/auth/Login'
import { createBrowserRouter, Link, Navigate, Outlet, RouterProvider } from 'react-router-dom'
import { toast, Toaster } from 'sonner'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Mark } from './components/Brand'
import { IdleGuard } from './components/IdleGuard'
import { StepUp } from './components/StepUp'
import { Button, PageTitle } from './components/ui'
import { AppLayout } from './layouts/AppLayout'
import { MORE } from './layouts/nav'
import { queryClient, refreshSession, startSession } from './lib/api'
import type { Role } from './lib/types'
import { useOnline } from './lib/useOnline'
import { useMe, useSession } from './stores/session'
import { useUi } from './stores/ui'

// Each screen is downloaded when it is first opened, so signing in stays light.
const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) => lazy(async () => ({ default: (await load())[name] }))
const Profile = page(() => import('./features/account/Profile'), 'Profile')
const Control = page(() => import('./features/admin/Control'), 'Control')
const AdminLoan = page(() => import('./features/admin/Loans'), 'AdminLoan')
const AdminLoans = page(() => import('./features/admin/Loans'), 'AdminLoans')
const AdminOperations = page(() => import('./features/admin/Operations'), 'AdminOperations')
const Overview = page(() => import('./features/admin/Overview'), 'Overview')
const People = page(() => import('./features/admin/People'), 'People')
const PersonDetail = page(() => import('./features/admin/People'), 'PersonDetail')
const Policy = page(() => import('./features/admin/Policy'), 'Policy')
const Reports = page(() => import('./features/admin/Reports'), 'Reports')
const LoanRequest = page(() => import('./features/partner/LoanRequest'), 'LoanRequest')
const PartnerLoan = page(() => import('./features/partner/Loans'), 'PartnerLoan')
const PartnerLoans = page(() => import('./features/partner/Loans'), 'PartnerLoans')
const Savings = page(() => import('./features/partner/Savings'), 'Savings')
const PartnerHome = page(() => import('./features/partner/Home'), 'PartnerHome')
const PartnerActivity = page(() => import('./features/partner/Activity'), 'PartnerActivity')
const Collect = page(() => import('./features/staff/Collect'), 'Collect')
const MyCollections = page(() => import('./features/staff/MyCollections'), 'MyCollections')
const PartnerAccount = page(() => import('./features/staff/PartnerAccount'), 'PartnerAccount')
const Fiche = page(() => import('./features/fiche/Fiche'), 'Fiche')
const HistoryHome = page(() => import('./features/history/History'), 'HistoryHome')
const HistoryRecord = page(() => import('./features/history/Record'), 'HistoryRecord')
const HistoryForm = page(() => import('./features/history/Form'), 'HistoryForm')
const HistoryMonths = page(() => import('./features/history/Months'), 'HistoryMonths')
const HistoryDebts = page(() => import('./features/history/Debts'), 'HistoryDebts')
const Cash = page(() => import('./features/cash/Cash'), 'Cash')
const Announcements = page(() => import('./features/announcements/Announcements'), 'Announcements')
const Agenda = page(() => import('./features/agenda/Agenda'), 'Agenda')
const DatePage = page(() => import('./features/agenda/DatePage'), 'DatePage')
const HistoryImport = page(() => import('./features/history/Import'), 'HistoryImport')
const HistoryBatch = page(() => import('./features/history/Import'), 'HistoryBatch')
const Requests = page(() => import('./features/staff/Requests'), 'Requests')
const Activate = page(() => import('./features/auth/Activate'), 'Activate')
const Register = page(() => import('./features/auth/Register'), 'Register')
const Verify = page(() => import('./features/auth/Verify'), 'Verify')

/** Picks the page for the role. This is only comfort: the server checks every request again. */
function For(pages: Partial<Record<Role, ReactElement>>) {
  return <ByRole pages={pages} />
}
function ByRole({ pages }: { pages: Partial<Record<Role, ReactElement>> }) {
  const { user } = useMe()
  return pages[user.role] ?? <Navigate to="/" replace />
}

const WAITS = [3, 6, 12, 20, 30, 30, 30, 30]

/** Shown while the session is checked. When the server does not answer, it asks again, less and less often, then stops. */
function Splash() {
  const { t } = useTranslation()
  const online = useOnline()
  const unavailable = useSession((s) => s.status === 'unavailable')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const wait = WAITS[attempt]
    if (!unavailable || !online || wait === undefined) return
    const timer = setTimeout(() => void refreshSession().then(() => setAttempt((n) => n + 1)), wait * 1000)
    return () => clearTimeout(timer)
  }, [unavailable, online, attempt])
  const retry = () => {
    setAttempt(0)
    useSession.setState({ status: 'starting' })
    void refreshSession()
  }
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center" role="status">
      <div>
        <Mark className={unavailable ? 'mx-auto size-16' : 'mx-auto size-16 animate-pulse'} />
        {(unavailable || !online) && (
          <>
            <p className="mt-5 max-w-xs text-muted">{t(!online ? 'net.offline' : attempt < WAITS.length ? 'net.waking' : 'error.NETWORK')}</p>
            <Button variant="secondary" className="mt-5" onClick={retry}>{t('common.retry')}</Button>
          </>
        )}
      </div>
    </div>
  )
}
function Private() {
  const { me, status } = useSession()
  if (!me && status !== 'signed-out') return <Splash />
  // A new key per account rebuilds the whole tree, so nothing from a previous user can stay on screen.
  return me ? <AppLayout key={me.user.id} /> : <Navigate to="/login" replace />
}
function Public() {
  const { me, status } = useSession()
  if (!me && status !== 'signed-out') return <Splash />
  return me ? <Navigate to="/" replace /> : <Outlet />
}
function More() {
  const { t } = useTranslation()
  return (
    <>
      <PageTitle title={t('nav.more')} />
      <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface">
        {MORE.map(({ to, key, icon: Icon }) => <li key={to}><Link to={to} className="flex min-h-16 items-center gap-4 px-5 font-medium hover:bg-sunken/60"><Icon className="size-5 text-brand" aria-hidden /><span className="flex-1">{t(`nav.${key}`)}</span><ChevronRight className="size-5 text-muted" aria-hidden /></Link></li>)}
      </ul>
    </>
  )
}

function Crash() {
  const { t } = useTranslation()
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center" role="alert">
      <div><Mark className="mx-auto size-16" /><p className="mt-5 mb-5 max-w-xs text-muted">{t('error.INTERNAL_ERROR')}</p><Button onClick={() => window.location.assign('/')}>{t('nav.home')}</Button></div>
    </div>
  )
}

const staff = (page: ReactElement) => For({ ADMIN: page, SUPERADMIN: page })
const desk = (page: ReactElement) => For({ ADMIN: page })
const boss = (page: ReactElement) => For({ SUPERADMIN: page })
const router = createBrowserRouter([
  { path: '/verify/:token', element: <Verify />, errorElement: <Crash /> },
  { path: '/activate', element: <Activate />, errorElement: <Crash /> },
  { element: <Public />, errorElement: <Crash />, children: [{ path: '/login', element: <Login /> }, { path: '/register', element: <Register /> }] },
  {
    element: <Private />,
    errorElement: <Crash />,
    children: [
      { path: '/', element: For({ PARTNER: <PartnerHome />, ADMIN: <Collect />, SUPERADMIN: <Overview /> }) },
      { path: '/savings', element: For({ PARTNER: <Savings /> }) },
      { path: '/loans', element: For({ PARTNER: <PartnerLoans />, ADMIN: <AdminLoans />, SUPERADMIN: <AdminLoans /> }) },
      { path: '/loans/new', element: For({ PARTNER: <LoanRequest /> }) },
      { path: '/loans/:id', element: For({ PARTNER: <PartnerLoan />, ADMIN: <AdminLoan />, SUPERADMIN: <AdminLoan /> }) },
      { path: '/fiche', element: For({ PARTNER: <Fiche /> }) },
      { path: '/fiche/:id', element: staff(<Fiche />) },
      // Mon espace: a superadmin is a member too, with the same pages as a partner.
      { path: '/me', element: boss(<PartnerHome />) },
      { path: '/me/savings', element: boss(<Savings />) },
      { path: '/me/loans', element: boss(<PartnerLoans />) },
      { path: '/me/loans/new', element: boss(<LoanRequest />) },
      { path: '/me/activity', element: boss(<PartnerActivity />) },
      // An admin who saved or borrowed before keeps their record, and finishes repaying.
      { path: '/me/fiche', element: staff(<Fiche />) },
      { path: '/me/loans/:id', element: staff(<PartnerLoan />) },
      { path: '/activity', element: For({ PARTNER: <PartnerActivity />, ADMIN: <MyCollections />, SUPERADMIN: <AdminOperations /> }) },
      { path: '/collect/:id', element: desk(<PartnerAccount />) },
      { path: '/requests', element: desk(<Requests />) },
      { path: '/history', element: staff(<HistoryHome />) },
      { path: '/history/new', element: staff(<HistoryForm />) },
      { path: '/history/months', element: staff(<HistoryMonths />) },
      { path: '/history/debts', element: staff(<HistoryDebts />) },
      { path: '/cash', element: staff(<Cash />) },
      { path: '/announcements', element: <Announcements /> },
      { path: '/dates', element: staff(<Agenda />) },
      { path: '/dates/:id', element: staff(<DatePage />) },
      { path: '/history/import', element: staff(<HistoryImport />) },
      { path: '/history/import/:id', element: staff(<HistoryBatch />) },
      { path: '/history/:id', element: staff(<HistoryRecord />) },
      { path: '/people', element: boss(<People />) },
      { path: '/people/:id', element: boss(<PersonDetail />) },
      { path: '/policy', element: boss(<Policy />) },
      { path: '/reports', element: boss(<Reports />) },
      { path: '/control', element: boss(<Control />) },
      { path: '/more', element: boss(<More />) },
      { path: '/profile', element: <Profile /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

function Updates() {
  const { t } = useTranslation()
  const { needRefresh: [ready], updateServiceWorker } = useRegisterSW({
    // An installed app can stay open for days: look for a new version every hour.
    onRegisteredSW: (_url, registration) => registration && setInterval(() => void registration.update().catch(() => undefined), 3_600_000),
  })
  const paying = useUi((s) => s.paying)
  useEffect(() => {
    if (!ready || paying) return
    const id = toast(t('net.update'), { duration: Infinity, action: { label: t('net.reload'), onClick: () => void updateServiceWorker(true) } })
    return () => void toast.dismiss(id)
  }, [ready, paying, t, updateServiceWorker])
  return null
}

export default function App() {
  const theme = useUi((s) => s.theme)
  const signedIn = useSession((s) => s.me !== null)
  useEffect(() => startSession(), [])
  return (
    <QueryClientProvider client={queryClient}>
      <LazyMotion strict features={() => import('./lib/motion').then((m) => m.default)}><MotionConfig reducedMotion="user">
        <Suspense fallback={<Splash />}><RouterProvider router={router} /></Suspense>
        {signedIn && <IdleGuard />}
        {signedIn && <StepUp />}
        <Updates />
        <Toaster theme={theme} position="top-center" richColors />
      </MotionConfig></LazyMotion>
    </QueryClientProvider>
  )
}
