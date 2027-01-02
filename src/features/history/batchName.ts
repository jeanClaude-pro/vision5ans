import type { TFunction } from 'i18next'
import { formatMonthYear } from '../../lib/format'
import type { PastImport } from '../../lib/types'

/** A file keeps its name; debts and months filled in on screen are named after them. */
export const batchName = (b: PastImport, t: TFunction) =>
  b.debts ? t('debts.batch', { count: b.debts.members }) : b.months ? (b.months.from === b.months.to ? t('months.nameOne', { month: formatMonthYear(`${b.months.from}-15`) }) : t('months.name', { from: formatMonthYear(`${b.months.from}-15`), to: formatMonthYear(`${b.months.to}-15`) })) : b.fileName
