import i18next from 'i18next';
import ar from './locales/ar.json' with { type: 'json' };
import en from './locales/en.json' with { type: 'json' };

await i18next.init({
  lng: process.env.DEFAULT_LOCALE || 'ar',
  fallbackLng: 'en',
  resources: { ar: { translation: ar }, en: { translation: en } },
});

export const t = (key, lng, vars) => i18next.t(key, { lng, ...vars });
export default i18next;
