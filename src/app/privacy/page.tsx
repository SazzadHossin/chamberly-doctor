'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ChevronLeft, Globe, Activity } from 'lucide-react';

const translations = {
  en: {
    backToHome: 'Back to Home',
    title: 'Privacy Policy',
    lastUpdated: 'Last Updated: September 2026',
    sec1Title: '1. Information We Collect',
    sec1Content: 'We collect information provided directly by you, including your full name, phone number, email address, medical registration credentials (BMDC number for doctors), NID documents, and fee records.',
    sec2Title: '2. How We Use Information',
    sec2Content: 'We use collected information to verify doctor identities, register patient accounts, book consultation serials, send one-time passwords (OTP) for secure record consent, process subscription payments, and log platform audit events.',
    sec3Title: '3. Patient Data Privacy & Medical Record Isolation',
    sec3Content: 'Patient appointment details, serial history, and billing records are stored securely in isolated Neon PostgreSQL environments with Row-Level Security (RLS). Cross-doctor medical record viewing is strictly OTP consent-gated. We never sell or share patient data with third-party advertisers.',
    sec4Title: '4. Data Security & Encryption',
    sec4Content: 'We employ database encryption, TLS transport security, and strict transaction session context to prevent unauthorized access or data alteration.',
    sec5Title: '5. Cookies & Session Storage',
    sec5Content: 'We use secure session cookies to store authentication tokens, enabling seamless navigation across dashboard features.',
    footerText: 'ChamberlyDoctor SaaS. All rights reserved.',
  },
  bn: {
    backToHome: 'হোমে ফিরে যান',
    title: 'গোপনীয়তা নীতি',
    lastUpdated: 'সর্বশেষ আপডেট: সেপ্টেম্বর ২০২৬',
    sec1Title: '১. সংগৃহীত তথ্য',
    sec1Content: 'আমরা আপনার দ্বারা সরাসরি প্রদত্ত তথ্য সংগ্রহ করি, যার মধ্যে রয়েছে আপনার নাম, মোবাইল নম্বর, ইমেল ঠিকানা, চিকিৎসা নিবন্ধনের বিবরণ (ডাক্তারদের জন্য BMDC নম্বর), এনআইডি কার্ড এবং বিলিং সংক্রান্ত তথ্য।',
    sec2Title: '২. তথ্যের ব্যবহার',
    sec2Content: 'আমরা সংগৃহীত তথ্য চিকিৎসকদের পরিচয় যাচাই, রোগীদের অ্যাকাউন্ট নিবন্ধন, চেম্বারের অ্যাপয়েন্টমেন্ট বুকিং, ওটিপি (OTP) এর মাধ্যমে মেডিকেল রেকর্ড সম্মতি, সাবস্ক্রিপশন ফি প্রসেস করা এবং অডিট লগ বজায় রাখার উদ্দেশ্যে ব্যবহার করি।',
    sec3Title: '৩. রোগীর তথ্য ও মেডিকেল রেকর্ড সুরক্ষা',
    sec3Content: 'রোগীদের অ্যাপয়েন্টমেন্টের বিবরণ, সিরিয়াল রেকর্ড এবং বিলিং তথ্য Neon PostgreSQL ডেটাবেসে রো-লেভেল সিকিউরিটি (RLS) এর মাধ্যমে শতভাগ সুরক্ষিত থাকে। অন্য ডাক্তারের প্রেসক্রিপশন বা রিপোর্ট দেখতে ১৫-মিনিটের ওটিপি রোগ অনুমতি বাধ্যতামুলক। আমরা কখনোই তৃতীয় কোনো বিপণন সংস্থার কাছে রোগীর তথ্য বিক্রি বা শেয়ার করি না।',
    sec4Title: '৪. ডেটা নিরাপত্তা ও এনক্রিপশন',
    sec4Content: 'আমরা অননুমোদিত ডেটা প্রকাশ বা পরিবর্তন রোধে ট্রান্সপোর্ট লেয়ার সিকিউরিটি ও এনক্রিপশন ব্যবহার করি।',
    sec5Title: '৫. কুকিজ ও সেশন কুকি',
    sec5Content: 'আমরা লগইন সেশনের টোকেন সংরক্ষণের জন্য নিরাপদ কুকি ব্যবহার করি, যা আপনার বিভিন্ন ড্যাশবোর্ড পেজের মধ্যে নিরাপদ যাতায়াত নিশ্চিত করে।',
    footerText: 'চেম্বারলি-ডাক্তার স্যাশ। সর্বস্বত্ব সংরক্ষিত।',
  },
};

export default function PrivacyPage() {
  const [lang, setLang] = useState<'en' | 'bn'>('en');

  useEffect(() => {
    const saved = localStorage.getItem('chamberly_lang') as 'en' | 'bn';
    if (saved) setLang(saved);
  }, []);

  const toggleLang = () => {
    const next = lang === 'en' ? 'bn' : 'en';
    setLang(next);
    localStorage.setItem('chamberly_lang', next);
  };

  const t = translations[lang];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans py-12 px-4 sm:px-6 relative overflow-hidden">
      <div className="max-w-3xl mx-auto relative z-10 space-y-8">
        {/* Navigation & Language Toggle */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-slate-600 hover:text-blue-600 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-xs transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{t.backToHome}</span>
          </Link>

          <button
            onClick={toggleLang}
            className="flex items-center space-x-1 text-xs font-bold bg-white text-slate-700 hover:bg-slate-100 px-3 py-2 rounded-xl border border-slate-200 shadow-xs transition-colors cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5 text-blue-600" />
            <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
          </button>
        </div>

        {/* Header */}
        <div className="space-y-3 text-center sm:text-left">
          <div className="flex items-center space-x-2.5">
            <div className="p-2.5 bg-blue-600 rounded-2xl shadow-md shadow-blue-500/20">
              <Activity className="h-6 w-6 text-white" />
            </div>
            <span className="text-2xl font-black tracking-tight text-slate-900">
              Chamberly<span className="text-blue-600">Doctor</span>
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 pt-2">
            {t.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium">
            {t.lastUpdated}
          </p>
        </div>

        {/* Content Box */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-xl text-xs sm:text-sm leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">{t.sec1Title}</h2>
            <p className="font-medium text-slate-600">{t.sec1Content}</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">{t.sec2Title}</h2>
            <p className="font-medium text-slate-600">{t.sec2Content}</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">{t.sec3Title}</h2>
            <p className="font-medium text-slate-600">{t.sec3Content}</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">{t.sec4Title}</h2>
            <p className="font-medium text-slate-600">{t.sec4Content}</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">{t.sec5Title}</h2>
            <p className="font-medium text-slate-600">{t.sec5Content}</p>
          </section>
        </div>

        {/* Footer info */}
        <div className="text-center text-xs text-slate-500 font-medium">
          © {new Date().getFullYear()} {t.footerText}
        </div>
      </div>
    </div>
  );
}

