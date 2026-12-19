import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import { en } from '../locales/en'
import { fr } from '../locales/fr'

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { fr: { translation: fr }, en: { translation: en } },
    fallbackLng: 'fr',
    supportedLngs: ['fr', 'en'],
    // French unless this person chose otherwise: the browser's own language is deliberately ignored.
    detection: { order: ['localStorage'], lookupLocalStorage: 'vision.language', caches: ['localStorage'] },
    interpolation: { escapeValue: false },
  })
const sync = (language: string) => {
  document.documentElement.lang = language
}
i18n.on('languageChanged', sync)
sync(i18n.language)

export default i18n
