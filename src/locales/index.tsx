import React, { createContext, useContext, useEffect, useState } from 'react';
import { arMessages, type LocaleMessages } from './ar';
import { enMessages } from './en';

export type Language = 'ar' | 'en';

interface I18nContextValue {
  lang: Language;
  dir: 'rtl' | 'ltr';
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: LocaleMessages;
}

const STORAGE_KEY = 'loan-ledger-lang';

const I18nContext = createContext<I18nContextValue | null>(null);

export function getInitialLanguage(): Language {
  if (typeof window === 'undefined') return 'en';
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === 'ar' || stored === 'en') return stored;
  const browserLang = (navigator.languages?.[0] || navigator.language || '').toLowerCase();
  return browserLang.startsWith('ar') ? 'ar' : 'en';
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(getInitialLanguage);

  const t = lang === 'en' ? enMessages : arMessages;
  const dir = t.dir;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    document.title = t.app.title;
  }, [lang, dir, t.app.title]);

  const setLang = (next: Language) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === 'ar' ? 'en' : 'ar'));

  return (
    <I18nContext.Provider value={{ lang, dir, setLang, toggleLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}

export { arMessages, enMessages };
export type { LocaleMessages };
