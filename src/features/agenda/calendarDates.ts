import { useApi } from '../../lib/api'
import { addDaysTo, localDay } from '../../lib/format'
import type { DateHead } from '../../lib/types'

/** A loan is repaid on this many dates. */
export const NEEDED = 3
/** The dates still to come. The next three are proposed; nobody has to look for them. */
export function useCalendarDates() {
  const from = addDaysTo(localDay(), 1)
  return useApi<{ items: DateHead[] }>('/agenda', { from, to: addDaysTo(from, 1100) })
}
export const proposed = (items: DateHead[] | undefined) => (items ?? []).slice(0, NEEDED).map((d) => d.id)
