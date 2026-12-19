import { Receipt, SlidersHorizontal } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useHistory } from '../lib/api'
import { localDay } from '../lib/format'
import type { Operation, OperationType } from '../lib/types'
import { OperationList } from './financial'
import { Button, Empty, Input, Loaded, More, Select } from './ui'

const EMPTY = { type: '', method: '', currency: '', from: '', to: '', reference: '' }

/** A filtered history. The server decides which operations the reader may see. */
export function Operations({ url, types, staff, withReference, footer }: { url: string; types: OperationType[]; staff?: boolean; withReference?: boolean; footer?: (op: Operation, close: () => void) => ReactNode }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState(EMPTY)
  const set = (key: keyof typeof filter) => (e: { target: { value: string } }) => setFilter({ ...filter, [key]: e.target.value })
  const used = Object.fromEntries(Object.entries(filter).filter(([, v]) => v))
  const count = Object.keys(used).length
  const query = useHistory<Operation>(url, used)
  return (
    <>
      <Button variant="secondary" icon={SlidersHorizontal} aria-expanded={open} onClick={() => setOpen(!open)}>{t('common.filter')}{count > 0 && ` (${count})`}</Button>
      {open && (
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-3xl border border-line p-4 md:grid-cols-3">
          {withReference && <div className="col-span-2 md:col-span-3"><Input label={t('ops.searchRef')} placeholder="CT-2026-000001" autoComplete="off" value={filter.reference} onChange={set('reference')} /></div>}
          {types.length > 1 && (
            <Select label={t('ops.type')} value={filter.type} onChange={set('type')}>
              <option value="">{t('common.all')}</option>{types.map((x) => <option key={x} value={x}>{t(`operation.${x}`)}</option>)}
            </Select>
          )}
          <Select label={t('method.label')} value={filter.method} onChange={set('method')}>
            <option value="">{t('common.all')}</option>{(['CASH', 'MOBILE_MONEY', 'BANK'] as const).map((m) => <option key={m} value={m}>{t(`method.${m}`)}</option>)}
          </Select>
          <Select label={t('common.currency')} value={filter.currency} onChange={set('currency')}><option value="">{t('common.all')}</option><option>USD</option><option>CDF</option></Select>
          <Input label={t('common.from')} type="date" max={filter.to || localDay()} value={filter.from} onChange={set('from')} />
          <Input label={t('common.to')} type="date" min={filter.from} max={localDay()} value={filter.to} onChange={set('to')} />
          {count > 0 && <Button variant="quiet" className="self-end" onClick={() => setFilter(EMPTY)}>{t('common.clear')}</Button>}
        </div>
      )}
      <div className="mt-5">
        <Loaded query={query}>
          {(items) => items.length === 0
            ? <Empty icon={Receipt} title={count ? t('operation.noMatch') : t('operation.empty')} {...(count ? {} : { hint: t('operation.emptyHint') })} />
            : <><OperationList items={items} staff={staff} footer={footer} /><More query={query} /></>}
        </Loaded>
      </div>
    </>
  )
}
