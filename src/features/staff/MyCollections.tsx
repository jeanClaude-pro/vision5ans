import { useTranslation } from 'react-i18next'
import { Operations } from '../../components/Operations'
import { PageTitle } from '../../components/ui'

export function MyCollections() {
  const { t } = useTranslation()
  return <><PageTitle title={t('nav.activity')} /><Operations staff url="/collect/operations" types={['CONTRIBUTION', 'REPAYMENT', 'INTEREST', 'DISBURSEMENT']} /></>
}
