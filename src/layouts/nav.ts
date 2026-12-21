import { Activity, ChartColumn, HandCoins, House, Inbox, LayoutGrid, PiggyBank, ScanLine, ShieldCheck, SlidersHorizontal, UserRound, UsersRound, type LucideIcon } from 'lucide-react'
import type { Role } from '../lib/types'

interface Item { to: string; key: 'home' | 'savings' | 'loans' | 'activity' | 'profile' | 'collect' | 'requests' | 'people' | 'policy' | 'control' | 'reports' | 'more' | 'manage'; icon: LucideIcon }
const item = (to: string, key: Item['key'], icon: LucideIcon): Item => ({ to, key, icon })

const profile = item('/profile', 'profile', UserRound)
const activity = item('/activity', 'activity', Activity)
const loans = item('/loans', 'loans', HandCoins)
const home = item('/', 'home', House)
const requests = item('/requests', 'requests', Inbox)
const people = item('/people', 'people', UsersRound)
const reports = item('/reports', 'reports', ChartColumn)
const collect = item('/collect', 'collect', ScanLine)

export const PHONE: Record<Role, Item[]> = {
  PARTNER: [home, item('/savings', 'savings', PiggyBank), loans, activity, profile],
  ADMIN: [item('/', 'collect', ScanLine), loans, requests, activity, profile],
  SUPERADMIN: [home, loans, people, activity, item('/more', 'more', LayoutGrid)],
}
export const DESKTOP: Record<Role, Item[]> = {
  PARTNER: PHONE.PARTNER,
  ADMIN: PHONE.ADMIN,
  SUPERADMIN: [home, loans, collect, requests, people, activity, reports, item('/policy', 'policy', SlidersHorizontal), item('/control', 'control', ShieldCheck), profile],
}
export const MORE: Item[] = [reports, collect, requests, item('/policy', 'policy', SlidersHorizontal), item('/control', 'control', ShieldCheck), profile]

/** Mon espace of an admin or superadmin: the partner pages under /me, and the way back to management. */
export const PERSONAL: Item[] = [
  item('/me', 'home', House), item('/me/savings', 'savings', PiggyBank), item('/me/loans', 'loans', HandCoins), item('/me/activity', 'activity', Activity),
  item('/', 'manage', LayoutGrid),
]
