import i18n from './i18n'
import { ApiError } from './api'
import { formatMoney } from './format'
import type { Currency } from './types'

export function errorText(error: unknown): string {
  const code = error instanceof ApiError ? error.code : 'unknown'
  const details = error instanceof ApiError ? { ...error.details } : {}
  const currency = details.currency as Currency | undefined
  for (const field of ['due', 'limit', 'available']) {
    if (currency && typeof details[field] === 'string') details[field] = formatMoney(details[field], currency)
  }
  return i18n.exists(`error.${code}`) ? i18n.t(`error.${code}`, details) : i18n.t('error.unknown')
}
