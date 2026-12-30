import { Check, Clock, Undo2, X, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Badge, type Tone } from '../../components/ui'
import { formatDay, formatMoney } from '../../lib/format'
import type { PastRecord, RecordStatus } from '../../lib/types'

const STATUS: Record<RecordStatus, { tone: Tone; icon: LucideIcon }> = {
  PENDING: { tone: 'notice', icon: Clock }, APPROVED: { tone: 'positive', icon: Check }, REJECTED: { tone: 'danger', icon: X }, CANCELLED: { tone: 'neutral', icon: X }, REVERSED: { tone: 'neutral', icon: Undo2 },
}
export function RecordBadge({ status }: { status: RecordStatus }) {
  const { t } = useTranslation()
  return <Badge {...STATUS[status]}>{t(`history.status.${status}`)}</Badge>
}

export function RecordList({ items }: { items: PastRecord[] }) {
  const { t } = useTranslation()
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
      {items.map((r) => (
        <li key={r.id}>
          <Link to={`/history/${r.id}`} className="flex items-start gap-3 px-4 py-3.5 hover:bg-sunken/60 focus-visible:-outline-offset-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{r.member?.fullName ?? t(`history.kind.${r.kind}`)}</span>
              <span className="block text-[0.8125rem] text-muted">{t(`history.kind.${r.kind}`)} · {formatDay(r.occurredOn)}{r.row !== null && ` · ${t('history.line', { row: r.row })}`}</span>
              {r.preparedBy && <span className="block truncate text-[0.8125rem] text-muted">{t('history.preparedBy', { name: r.preparedBy.fullName })}</span>}
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1.5"><span className="money font-semibold">{formatMoney(r.amount, r.currency)}</span><RecordBadge status={r.status} /></span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
