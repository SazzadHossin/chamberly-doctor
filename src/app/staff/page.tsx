'use client';

import { useLang } from '@/context/LanguageContext';
import { ShieldCheck, Activity } from 'lucide-react';

const translations = {
  en: {
    welcome: 'Welcome to Support Staff Dashboard',
    subtitle: 'Select an option from the sidebar to manage your tasks.',
  },
  bn: {
    welcome: 'সাপোর্ট স্টাফ ড্যাশবোর্ডে স্বাগতম',
    subtitle: 'আপনার কাজগুলো পরিচালনা করতে সাইডবার থেকে একটি অপশন বেছে নিন।',
  },
};

export default function StaffDashboard() {
  const { lang } = useLang();
  const t = translations[lang];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-purple-500" />
            {t.welcome}
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-1">
            {t.subtitle}
          </p>
        </div>
      </div>
      
      <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center shadow-sm">
        <Activity className="h-16 w-16 text-slate-300 mx-auto mb-4" />
        <h2 className="text-lg font-bold text-slate-700">{t.welcome}</h2>
        <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">{t.subtitle}</p>
      </div>
    </div>
  );
}
