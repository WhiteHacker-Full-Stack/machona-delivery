import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { defaultLocale, resources } from './translations';

void i18n.use(initReactI18next).init({
  compatibilityJSON: 'v4',
  lng: defaultLocale,
  fallbackLng: defaultLocale,
  resources,
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
