import { useQuery } from '@tanstack/react-query'
import { BadgeCheck, ShieldX, Undo2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'
import { Loaded, Rows } from '../../components/ui'
import { ApiError, get } from '../../lib/api'
import { formatDateTime, formatMoney } from '../../lib/format'
import type { Operation } from '../../lib/types'
import { AuthLayout } from './AuthLayout'

type Receipt = Pick<Operation, 'reference' | 'type' | 'status' | 'currency' | 'amount' | 'createdAt'>

export function Verify() {
  const { t } = useTranslation()
  const { token = '' } = useParams()
  const query = useQuery({
    queryKey: ['verify', token],
    queryFn: () => get<Receipt>(`/verify/${encodeURIComponent(token)}`).catch((e: unknown) => {
      if (e instanceof ApiError && ['NOT_FOUND', 'VALIDATION_ERROR'].includes(e.code)) return null
      throw e
    }),
  })
  return (
    <AuthLayout>
      <h1 className="mb-6 text-2xl font-bold tracking-tight">{t('verify.title')}</h1>
      <Loaded query={query}>
        {(r) => r ? (
          <div>
            <p className={`flex items-center gap-2 font-semibold ${r.status === 'POSTED' ? 'text-positive' : 'text-notice'}`}>
              {r.status === 'POSTED' ? <BadgeCheck className="size-6" aria-hidden /> : <Undo2 className="size-6" aria-hidden />}
              {r.status === 'POSTED' ? t('verify.genuine') : t('verify.reversed')}
            </p>
            <p className="money mt-4 text-4xl font-bold tracking-tight">{formatMoney(r.amount, r.currency)}</p>
            <Rows className="mt-3" rows={[[t('ops.type'), t(`operation.${r.type}`)], [t('operation.reference'), r.reference], [t('operation.date'), formatDateTime(r.createdAt)]]} />
          </div>
        ) : (
          <div>
            <p className="flex items-center gap-2 font-semibold text-danger"><ShieldX className="size-6" aria-hidden />{t('verify.fake')}</p>
            <p className="mt-2 text-muted">{t('verify.fakeHint')}</p>
          </div>
        )}
      </Loaded>
    </AuthLayout>
  )
}
