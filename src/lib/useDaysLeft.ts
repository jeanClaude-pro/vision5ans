import { useTranslation } from 'react-i18next'

/** "aujourd'hui", "demain", "dans 5 jours". */
export function useDaysLeft() {
  const { t } = useTranslation()
  return (days: number) => (days < 0 ? t('agenda.past') : days === 0 ? t('agenda.today') : days === 1 ? t('agenda.tomorrow') : t('agenda.inDays', { count: days }))
}
