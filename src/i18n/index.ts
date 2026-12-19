import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import en from './locales/en.json';
import zh from './locales/zh.json';
import es from './locales/es.json';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'zh', label: 'Chinese (Simplified)', nativeLabel: '简体中文' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español' },
  // Future languages can be registered here (e.g., nb):
  // { code: 'nb', label: 'Norwegian', nativeLabel: 'Norsk' },
] as const;

export const LANGUAGE_STORAGE_KEY = 'our2026_lang';

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      zh: { translation: zh },
      es: { translation: es },
    },
    fallbackLng: 'en',
    supportedLngs: ['en', 'zh', 'es'],
    nonExplicitSupportedLngs: true,
    load: 'languageOnly',
    detection: {
      order: ['localStorage', 'navigator', 'htmlTag'],
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
      caches: ['localStorage'],
    },
    interpolation: {
      escapeValue: false,
    },
  });

// Keep <html lang> in sync
const updateHtmlLang = (lng: string) => {
  if (lng.startsWith('zh')) document.documentElement.lang = 'zh-CN';
  else if (lng.startsWith('es')) document.documentElement.lang = 'es';
  else document.documentElement.lang = 'en';
};
updateHtmlLang(i18n.language || 'en');
i18n.on('languageChanged', updateHtmlLang);

export default i18n;
