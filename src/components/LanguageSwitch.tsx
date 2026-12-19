import { useTranslation } from 'react-i18next'
import { send } from '../lib/api'
import type { Me } from '../lib/types'
import { useSession } from '../stores/session'
import { Segmented } from './ui'

function useLanguage() {
  const { i18n } = useTranslation()
  const change = (language: 'fr' | 'en') => {
    void i18n.changeLanguage(language)
    // Also saved on the account, because receipts and statements are written on the server.
    if (useSession.getState().me) {
      void send<Me>('patch', '/auth/me', { language }).then((me) => useSession.setState({ me })).catch(() => undefined)
    }
  }
  return { language: (i18n.language === 'en' ? 'en' : 'fr') as 'fr' | 'en', change }
}
export function LanguageSwitch({ showLabel = false }: { showLabel?: boolean }) {
  const { t } = useTranslation()
  const { language, change } = useLanguage()
  return <Segmented label={t('profile.language')} showLabel={showLabel} value={language} onChange={change} options={[{ value: 'fr', label: 'Français' }, { value: 'en', label: 'English' }]} />
}
