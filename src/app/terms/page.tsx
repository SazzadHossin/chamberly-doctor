'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ChevronLeft, Globe, Activity } from 'lucide-react';

const translations = {
  en: {
    backToHome: 'Back to Home',
    title: 'Terms & Conditions',
    lastUpdated: 'Last Updated: September 2026',
    sec1Title: '1. Agreement to Terms',
    sec1Content: 'By accessing or using the ChamberlyDoctor platform, you agree to comply with and be bound by these Terms and Conditions. If you do not agree, please do not use the services.',
    sec2Title: '2. Doctor Registration & BMDC Verification Policy',
    sec2Content: 'Only doctors verified and registered under the Bangladesh Medical and Dental Council (BMDC) are authorized to set up professional practice accounts. BMDC registration credentials and NID documents are subject to manual verification by Super Admin prior to account activation. Any fraudulent or misleading submission will lead to instant account termination and reporting to authorities.',
    sec3Title: '3. Patient Appointments & Live Queue Management',
    sec3Content: 'The platform serves as an administrative queue scheduling tool for medical practices. ChamberlyDoctor is not responsible for medical advice, treatment outcomes, diagnostic results, or consultation cancellations between the doctor and patient.',
    sec4Title: '4. User Account & Data Security',
    sec4Content: 'You are responsible for safeguarding your account login credentials, passwords, and OTP verification codes. You agree to notify us immediately of any unauthorized account access or security breaches.',
    sec5Title: '5. Patient Record Privacy & Consent Engine',
    sec5Content: 'Cross-doctor patient medical records, past prescriptions, and lab test results are protected by a 15-minute OTP patient consent engine. No medical records are disclosed to third parties.',
    sec6Title: '6. Subscription Plans, Fees & Refund Policy',
    sec6Content: 'Doctor subscription plans are purchased and renewed manually. Payments can be submitted via designated merchant bKash or Nagad channels with the Transaction ID (TrxID) submitted for Super Admin verification. All payments are final and non-refundable.',
    footerText: 'ChamberlyDoctor SaaS. All rights reserved.',
  },
  bn: {
    backToHome: 'হোমে ফিরে যান',
    title: 'শর্তাবলী ও নীতিমালা',
    lastUpdated: 'সর্বশেষ আপডেট: সেপ্টেম্বর ২০২৬',
    sec1Title: '১. শর্তাবলীতে সম্মতি',
    sec1Content: 'চেম্বারলি-ডাক্তার প্ল্যাটফর্ম ব্যবহার করার মাধ্যমে আপনি এই শর্তাবলী মেনে চলতে এবং এর দ্বারা বাধ্য থাকতে সম্মত হচ্ছেন। আপনি যদি এই শর্তাবলীতে সম্মত না হন, তবে অনুগ্রহ করে সেবা গ্রহণ থেকে বিরত থাকুন।',
    sec2Title: '২. ডাক্তার রেজিস্ট্রেশন ও বিএমডিসি ভেরিফিকেশন নীতি',
    sec2Content: 'শুধুমাত্র বাংলাদেশ মেডিকেল অ্যান্ড ডেন্টাল কাউন্সিল (BMDC) নিবন্ধিত চিকিৎসকদের পেশাদার অ্যাকাউন্ট তৈরি করার অনুমতি রয়েছে। রেজিস্ট্রেশনের সময় বিএমডিসি সনদ ও এনআইডি কার্ড জমা দেওয়া বাধ্যতামূলক এবং তা এডমিন পর্যালোচনার পরেই অ্যাকাউন্ট সক্রিয় করা হয়। মিথ্যা বা ভুয়া তথ্য প্রদান করলে তাৎক্ষণিকভাবে অ্যাকাউন্ট বাতিল ও আইনি পদক্ষেপ নেওয়া হবে।',
    sec3Title: '৩. রোগী অ্যাপয়েন্টমেন্ট ও লাইভ কিউ ব্যবস্থাপনা',
    sec3Content: 'এই প্ল্যাটফর্মটি শুধুমাত্র একটি প্রশাসনিক সিরিয়াল বা কিউ শিডিউলিং টুল হিসেবে কাজ করে। ডাক্তার ও রোগীর মধ্যকার চিকিৎসা পরামর্শ, চিকিৎসার মান, রোগ নির্ণয়ের ফলাফল বা অ্যাপয়েন্টমেন্ট বাতিলে জন্য চেম্বারলি-ডাক্তার প্ল্যাটফর্ম দায়ী থাকবে না।',
    sec4Title: '৪. ইউজার অ্যাকাউন্ট ও ডেটা নিরাপত্তা',
    sec4Content: 'আপনার অ্যাকাউন্ট সংক্রান্ত তথ্য, পাসওয়ার্ড এবং ওটিপি (OTP) কোডের নিরাপত্তা বজায় রাখার দায়িত্ব সম্পূর্ণ আপনার। অ্যাকাউন্টের কোনো অননুমোদিত ব্যবহার বা অনিয়ম দেখলে অবিলম্বে আমাদের অবহিত করতে আপনি সম্মত আছেন।',
    sec5Title: '৫. রোগীর মেডিকেল রেকর্ড ও কনসেন্ট ইঞ্জিন',
    sec5Content: 'রোগীর পূর্বের মেডিকেল রেকর্ড, প্রেসক্রিপশন বা রিপোর্ট দেখতে ১৫-মিনিটের ওটিপি (OTP) রোগীর অনুমতি আবশ্যক। রোগীর চিকিৎসা সংক্রান্ত কোনো তথ্য তৃতীয় পক্ষের কাছে প্রকাশ করা হয় না।',
    sec6Title: '৬. সাবস্ক্রিপশন প্ল্যান, ফি ও রিফান্ড নীতি',
    sec6Content: 'সাবস্ক্রিপশন প্ল্যানগুলো ম্যানুয়ালি কিনতে ও নবায়ন করতে হয়। ড্যাশবোর্ড থেকে আমাদের মার্চেন্ট অ্যাকাউন্ট (বিকাশ, নগদ) ফি পাঠিয় Transaction ID (TrxID) সাবমিট করার পর এডমিন ভেরিফাই করে একাউন্ট সক্রিয় করবে। সকল পেমেন্ট চূড়ান্ত এবং অফেরতযোগ্য।',
    footerText: 'চেম্বারলি-ডাক্তার স্যাশ। সর্বস্বত্ব সংরক্ষিত।',
  },
};

export default function TermsPage() {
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

          <section className="space-y-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">{t.sec6Title}</h2>
            <p className="font-medium text-slate-600">{t.sec6Content}</p>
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

