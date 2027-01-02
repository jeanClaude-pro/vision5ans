import i18n from 'i18next'
import type { Currency, Money } from './types'

export const SCALE: Record<Currency, number> = { USD: 2, CDF: 0 }
const locale = () => (i18n.language === 'en' ? 'en-GB' : 'fr-FR')

/** Works on the text itself, so no amount ever goes through a floating-point number. */
export function formatMoney(amount: Money, currency: Currency) {
  const en = i18n.language === 'en'
  const negative = amount.startsWith('-')
  const [whole = '0', cents] = amount.replace('-', '').split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, en ? ',' : '\u202f')
  const number = cents ? `${grouped}${en ? '.' : ','}${cents}` : grouped
  const text = currency === 'USD' ? (en ? `$${number}` : `${number}\u00a0$`) : en ? `FC\u00a0${number}` : `${number}\u00a0FC`
  return negative ? `−${text}` : text
}
export const isZero = (amount: Money) => /^-?0*(\.0*)?$/.test(amount)

/** "1 250,5" → "1250.5". Returns null when the text is not a valid amount for this currency. */
export function parseAmount(text: string, currency: Currency): Money | null {
  const clean = text.replace(/[\s\u202f\u00a0]/g, '').replace(',', '.')
  const pattern = SCALE[currency] ? /^\d{1,12}(\.\d{1,2})?$/ : /^\d{1,12}$/
  return pattern.test(clean) && !isZero(clean) ? clean : null
}

/** Three equal parts to the cent, the last one with the rest: the same split as the server, on whole cents. */
export function splitInThree(amount: Money): Money[] {
  const [whole = '0', cents = ''] = amount.split('.')
  const all = BigInt(whole + cents.padEnd(2, '0').slice(0, 2))
  const part = all / 3n
  return [part, part, all - part * 2n].map((v) => `${v / 100n}.${String(v % 100n).padStart(2, '0')}`)
}

const toDate = (value: string) => new Date(value.length === 10 ? `${value}T12:00:00` : value)
export const formatDay = (value: string) => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(toDate(value))
export const formatShortDay = (value: string) => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(toDate(value))
export const formatDateTime = (value: string) => new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(toDate(value))
export const formatMonth = (value: string) => new Intl.DateTimeFormat(locale(), { month: 'short' }).format(toDate(value.length === 7 ? `${value}-15` : value))
export const formatMonthYear = (value: string) => new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).format(toDate(value))
export const formatRate = (bps: number) => `${(bps / 100).toLocaleString(locale())}\u00a0%`

export const localDay = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
/** Calendar days on the text of a date, without any time zone. */
export function addDaysTo(day: string, days: number) {
  const date = new Date(`${day}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
/** Days from today to a calendar day. */
export const daysUntil = (day: string) => Math.round((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${localDay()}T12:00:00Z`)) / 86_400_000)
export const monthOf = (day: string) => day.slice(0, 7)
/** "2026-12" plus 1 is "2027-01". */
export function addMonthsTo(month: string, by: number) {
  const [y = 0, m = 1] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7)
}
/** The days shown for a month: whole weeks, Monday first. */
export function gridOf(month: string) {
  const first = `${month}-01`
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7
  const last = addDaysTo(`${addMonthsTo(month, 1)}-01`, -1)
  const cells = Math.ceil((lead + Number(last.slice(8))) / 7) * 7
  return Array.from({ length: cells }, (_, i) => addDaysTo(first, i - lead))
}

export const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('')
