import * as Localization from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { defaultLocale, resources } from './translations';

const detectedLanguage = Localization.getLocales()[0]?.languageCode;
const fallbackLanguage =
  detectedLanguage && ['uz', 'ru', 'en'].includes(detectedLanguage)
    ? detectedLanguage
    : defaultLocale;

void i18n.use(initReactI18next).init({
  compatibilityJSON: 'v4',
  lng: fallbackLanguage,
  fallbackLng: defaultLocale,
  resources,
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
