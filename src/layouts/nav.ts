import { Activity, CalendarDays, ChartColumn, Landmark, Megaphone, FileText, HandCoins, History, House, Inbox, LayoutGrid, PiggyBank, ScanLine, ShieldCheck, SlidersHorizontal, UserRound, UsersRound, type LucideIcon } from 'lucide-react'
import type { Role } from '../lib/types'

interface Item { to: string; key: 'home' | 'savings' | 'loans' | 'activity' | 'profile' | 'collect' | 'requests' | 'people' | 'policy' | 'control' | 'reports' | 'more' | 'manage' | 'fiche' | 'history' | 'dates' | 'cash' | 'announcements'; icon: LucideIcon }
const item = (to: string, key: Item['key'], icon: LucideIcon): Item => ({ to, key, icon })

const profile = item('/profile', 'profile', UserRound)
const activity = item('/activity', 'activity', Activity)
const loans = item('/loans', 'loans', HandCoins)
const home = item('/', 'home', House)
const people = item('/people', 'people', UsersRound)
const reports = item('/reports', 'reports', ChartColumn)
const savings = item('/savings', 'savings', PiggyBank)
const fiche = item('/fiche', 'fiche', FileText)
const history = item('/history', 'history', History)
const dates = item('/dates', 'dates', CalendarDays)
const cash = item('/cash', 'cash', Landmark)
const news = item('/announcements', 'announcements', Megaphone)
const counter = item('/', 'collect', ScanLine)
const requests = item('/requests', 'requests', Inbox)

/** Five at most on a phone. What does not fit is one touch away, on the home page or under "Plus". */
export const PHONE: Record<Role, Item[]> = {
  PARTNER: [home, fiche, savings, loans, profile],
  ADMIN: [counter, loans, requests, history, profile],
  SUPERADMIN: [home, loans, people, activity, item('/more', 'more', LayoutGrid)],
}
export const MORE: Item[] = [news, cash, dates, history, reports, item('/policy', 'policy', SlidersHorizontal), item('/control', 'control', ShieldCheck), profile]
export const DESKTOP: Record<Role, Item[]> = {
  PARTNER: [home, news, fiche, savings, loans, activity, profile],
  ADMIN: [counter, news, cash, loans, requests, dates, history, activity, profile],
  SUPERADMIN: [home, loans, people, activity, ...MORE],
}

/** Mon espace of a superadmin, who is a member too: the partner pages under /me, and the way back. */
export const PERSONAL: Item[] = [
  item('/me', 'home', House), item('/me/fiche', 'fiche', FileText), item('/me/savings', 'savings', PiggyBank), item('/me/loans', 'loans', HandCoins),
  item('/', 'manage', LayoutGrid),
]
