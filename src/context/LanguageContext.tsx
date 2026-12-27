'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import en from '@/locales/en.json';
import bn from '@/locales/bn.json';

export type Lang = 'en' | 'bn';

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  t: (key: string, params?: Record<string, string | number>) => any;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

// Utility to convert English numbers to Bengali
export function toBengaliDigits(num: string | number): string {
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return num.toString().replace(/[0-9]/g, (digit) => bnDigits[parseInt(digit)]);
}

// Fallback logic to traverse dictionary
const getTranslation = (dictionary: any, key: string): string | undefined => {
  return key.split('.').reduce((acc, curr) => (acc && acc[curr] !== undefined ? acc[curr] : undefined), dictionary);
};

export function LanguageProvider({ children, initialLang = 'en' }: { children: React.ReactNode, initialLang?: Lang }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    const saved = localStorage.getItem('chamberly_lang') as Lang | null;
    if (saved && saved !== lang) {
      // If local storage differs from cookie (e.g. user toggled in another tab), prioritize local storage for this session
      setLangState(saved);
      document.cookie = `chamberly_lang=${saved}; path=/; max-age=31536000`;
    }
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    localStorage.setItem('chamberly_lang', next);
    document.cookie = `chamberly_lang=${next}; path=/; max-age=31536000`;
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'en' ? 'bn' : 'en');
  }, [lang, setLang]);

  // Translation function with dynamic interpolation and fallback
  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      const dictionary = lang === 'bn' ? bn : en;
      let text = getTranslation(dictionary, key);

      // Fallback to English if missing in Bengali
      if (text === undefined && lang === 'bn') {
        text = getTranslation(en, key);
      }

      // If still missing, return the key itself
      if (text === undefined) {
        return key;
      }

      // Handle interpolation {param}
      if (params) {
        Object.entries(params).forEach(([paramKey, paramValue]) => {
          let valueStr = paramValue.toString();
          // Auto-convert numbers to Bengali if current lang is bn
          if (lang === 'bn' && typeof paramValue === 'number') {
            valueStr = toBengaliDigits(paramValue);
          } else if (lang === 'bn' && !isNaN(Number(paramValue))) {
            valueStr = toBengaliDigits(paramValue);
          }
          text = (text as string).replace(new RegExp(`{${paramKey}}`, 'g'), valueStr);
        });
      }

      return text as any;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLang must be used within LanguageProvider');
  
  // To prevent breaking legacy components that expect `t.property`,
  // we return the raw translation object here.
  const tObj = context.lang === 'bn' ? bn : en;
  
  return { 
    lang: context.lang, 
    setLang: context.setLang, 
    toggleLang: context.toggleLang, 
    t: tObj as any 
  };
}

export function useTranslation() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useTranslation must be used within LanguageProvider');
  return { t: context.t, lang: context.lang, toggleLang: context.toggleLang, setLang: context.setLang };
}
