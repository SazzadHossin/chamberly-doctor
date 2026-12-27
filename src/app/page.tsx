'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Activity,
  FileText,
  CheckCircle2,
  ArrowRight,
  Globe,
  Users,
  Building2,
  Zap,
  Phone,
  Mail,
  ShieldCheck,
  Stethoscope,
  Clock,
  Sparkles,
  Lock,
  CreditCard,
  Award,
  MapPin,
  MessageSquare,
} from 'lucide-react';

const translations = {
  en: {
    brandNamePrefix: 'Chamberly',
    brandNameAccent: '-Doctor',
    brandTagline: '',
    home: 'Home',
    doctors: 'Doctors',
    features: 'Features',
    howItWorks: 'How It Works',
    contact: 'Contact',
    signIn: 'Sign In',
    signUp: 'Sign Up',
    patientSignUp: 'Patient Registration',
    doctorSignUp: 'Doctor Registration',
    heroBadge: 'Better Health • Brighter Future for Bangladesh 🇧🇩',
    heroTitlePrefix: 'Smart Serial & Practice ',
    heroTitleAccent: 'Management for Doctors',
    heroDesc:
      'Manage multiple chambers, control real-time patient queues, issue digital prescriptions, and record fees — all from your phone. BMDC-verified platform for doctors in Bangladesh.',
    bookAppointmentBtn: 'Book Serial Now',
    doctorSignUpBtn: 'Doctor Registration & BMDC Verify',
    statDoctors: 'Verified Doctors',
    statPatients: 'Registered Patients',
    statDistricts: 'Pan-Bangladesh Cities',
    statUptime: 'System Uptime',
    callNext: 'Call Next Patient',
    waiting: 'Waiting',
    calling: 'Now Calling',
    done: 'Done',
    token: 'Token',
    bmdcBadge: 'BMDC Verified Platform',
    footerText: 'Chamberly. All rights reserved.',
    madeIn: 'Crafted for doctors & patients across Bangladesh 🇧🇩',
    terms: 'Terms & Conditions',
    privacy: 'Privacy Policy',
    contactTitle: 'Official Support & Inquiries',
    contactDesc: 'Need onboarding assistance, BMDC verification support, or technical help? Reach out to our team.',
    callLabel: 'Direct Hotline',
    emailLabel: 'Support Email',
    whatsappLabel: 'WhatsApp Support',
    supportNumber: '01903111002',
    supportEmail: 'chamberlydoctor@gmail.com',
    specialtiesTitle: 'Find Top Specialists Across Specialties',
    specialtiesSub: 'Connect with verified medical practitioners from leading medical institutions in Bangladesh.',
    featuresTitle: 'Engineered Specifically for Bangladeshi Private Practices',
    featuresSub: 'Comprehensive operations management from prescription writing to real-time serial tokens.',
    howTitle: 'Up & Running in 3 Simple Steps',
    howSub: 'Get started with Chamberly Doctor SaaS in minutes.',
    step1Title: 'Register & Submit BMDC',
    step1Desc: 'Sign up and upload your BMDC certificate and NID document for instant Super Admin verification.',
    step2Title: 'Configure Chambers & Fees',
    step2Desc: 'Set your consultation hours, first-visit fee (৳), follow-up fee, and assistant permissions.',
    step3Title: 'Share Booking Link & Go Live',
    step3Desc: 'Share your public profile. Patients book serials online while you call tokens directly from your phone.',
    liveQueueTitle: 'Dhanmondi Chamber Live Queue',
    liveDemoBadge: 'Live Demo',
    bmdcNote: 'BMDC Certificate Verification & NID Protection Mandatory',
    medicine: 'Medicine',
    neurology: 'Neurology',
    cardiology: 'Cardiology',
    pediatrics: 'Pediatrics',
    gynecology: 'Gynecology',
    orthopedics: 'Orthopedics',
    specialistCount: 'Specialist Doctors',
    feat1Title: 'Real-Time Live Queue Tokens',
    feat1Desc: 'Patients track their serial number live from home. Eliminates overcrowded waiting rooms and reduces patient anxiety.',
    feat2Title: 'Multi-Chamber Management',
    feat2Desc: 'Manage Dhanmondi, Uttara, Chittagong chambers with different fee structures (৳) and schedules from one single phone.',
    feat3Title: 'Authentic 2-Column E-Prescription',
    feat3Desc: 'Standard Bangladeshi 2-column prescription pad (C/C, O/E, Ix, Advice + Rx 1+0+1 dosage) with 1-click A4 PDF print.',
    feat4Title: 'One-Click Taka (৳) Billing',
    feat4Desc: 'Record cash, bKash, and Nagad fee collections. Apply discounts and print instant invoices for patients.',
    feat5Title: 'BMDC & NID Verification',
    feat5Desc: 'Strict document verification for doctor registration protecting patient safety and platform legitimacy.',
    feat6Title: '15-Min Patient Consent Engine',
    feat6Desc: 'Cross-doctor patient record access is strictly OTP-gated. Patient medical history stays 100% private.',
  },
  bn: {
    brandNamePrefix: 'চেম্বারলি',
    brandNameAccent: '-ডাক্তার',
    brandTagline: '',
    home: 'হোম',
    doctors: 'ডাক্তারগণ',
    features: 'ফিচারসমূহ',
    howItWorks: 'কীভাবে কাজ করে',
    contact: 'যোগাযোগ',
    signIn: 'লগইন',
    signUp: 'সাইন আপ',
    patientSignUp: 'রোগী রেজিস্ট্রেশন',
    doctorSignUp: 'ডাক্তার রেজিস্ট্রেশন',
    heroBadge: 'স্মার্ট চেম্বার ব্যবস্থাপনা • বাংলাদেশের ডাক্তারদের সেরা সমাধান 🇧🇩',
    heroTitlePrefix: 'স্মার্ট সিরিয়াল ও চেম্বার ',
    heroTitleAccent: 'ম্যানেজমেন্ট ডাক্তারদের জন্য',
    heroDesc:
      'একাধিক চেম্বার পরিচালনা করুন, রিয়েল-টাইমে সিরিয়াল নিয়ন্ত্রণ করুন, ডিজিটাল প্রেসক্রিপশন তৈরি করুন এবং ফি সংগ্রহ করুন — সবকিছু ফোন দিয়েই। বাংলাদেশের নিবন্ধিত ডাক্তারদের বিশ্বস্ত প্ল্যাটফর্ম।',
    bookAppointmentBtn: 'অনলাইনে সিরিয়াল নিন',
    doctorSignUpBtn: 'ডাক্তার রেজিস্ট্রেশন ও বিএমডিসি জমা',
    statDoctors: 'ভেরিফাইড ডাক্তারগণ',
    statPatients: 'নিবন্ধিত রোগীগণ',
    statDistricts: 'জেলা ও প্রধান শহর',
    statUptime: 'সিস্টেম আপটাইম',
    callNext: 'পরবর্তী রোগী ডাকুন',
    waiting: 'অপেক্ষমাণ',
    calling: 'ডাকা হচ্ছে',
    done: 'সম্পন্ন',
    token: 'টোকেন',
    bmdcBadge: 'BMDC নিবন্ধিত ও ভেরিফাইড প্ল্যাটফর্ম',
    footerText: 'চেম্বারলি। সর্বস্বত্ব সংরক্ষিত।',
    madeIn: 'বাংলাদেশের ডাক্তার ও রোগীদের জন্য তৈরি 🇧🇩',
    terms: 'শর্তাবলী ও নীতিমালা',
    privacy: 'গোপনীয়তা নীতি',
    contactTitle: 'অফিসিয়াল সাপোর্ট ও হেল্পলাইন',
    contactDesc: 'একাউন্ট সক্রিয়করণ, বিএমডিসি ভেরিফিকেশন বা প্রযুক্তিগত সহায়তার জন্য আমাদের টিমের সাথে সরাসরি কথা বলুন।',
    callLabel: 'সরাসরি হটলাইন',
    emailLabel: 'সাপোর্ট ইমেল',
    whatsappLabel: 'হোয়াটসঅ্যাপ সাপোর্ট',
    supportNumber: '01903111002',
    supportEmail: 'chamberlydoctor@gmail.com',
    specialtiesTitle: 'বিশেষজ্ঞতার ভিত্তিতে সেরা ডাক্তার খুঁজুন',
    specialtiesSub: 'বাংলাদেশের শীর্ষ চিকিৎসা প্রতিষ্ঠানের বিএমডিসি ভেরিফাইড অভিজ্ঞ ডাক্তারদের সেবা নিন।',
    featuresTitle: 'বাংলাদেশের প্রাইভেট চেম্বারের জন্য বিশেষভাবে তৈরি',
    featuresSub: 'ডিজিটাল প্রেসক্রিপশন তৈরি থেকে শুরু করে লাইভ সিরিয়াল টোকেন — সবকিছু একই সফটওয়্যারে।',
    howTitle: 'সহজ ৩টি ধাপে শুরু করুন',
    howSub: 'মাত্র কয়েক মিনিটেই চেম্বারলি ডক্টর প্ল্যাটফর্মে আপনার চেম্বার যুক্ত করুন।',
    step1Title: 'রেজিস্ট্রেশন ও বিএমডিসি জমা',
    step1Desc: 'রেজিস্ট্রেশন করুন এবং এডমিন ভেরিফিকেশনের জন্য আপনার বিএমডিসি সনদ ও এনআইডি আপলোড করুন।',
    step2Title: 'চেম্বার ও ফি সেটআপ',
    step2Desc: 'চেম্বারের সময়সূচী, নতুন ভিজিট ফি (৳), ফলো-আপ ফি এবং অ্যাসিস্ট্যান্টের পারমিশন সিলেক্ট করুন।',
    step3Title: 'লিংক শেয়ার ও লাইভ হন',
    step3Desc: 'আপনার বুকিং লিংক রোগীর সাথে শেয়ার করুন। রোগীরা অনলাইনে সিরিয়াল নেবে, আপনি ফোন থেকেই কল দেবেন।',
    liveQueueTitle: 'ধানমন্ডি চেম্বার লাইভ সিরিয়াল',
    liveDemoBadge: 'লাইভ ডেমো',
    bmdcNote: 'বিএমডিসি সনদ যাচাইকরণ ও এনআইডি কার্ড সুরক্ষা বাধ্যতামূলক',
    medicine: 'মেডিসিন',
    neurology: 'নিউরোলজি',
    cardiology: 'কার্ডিওলজি',
    pediatrics: 'শিশু রোগ',
    gynecology: 'স্ত্রী রোগ ও প্রসূতি',
    orthopedics: 'অর্থোপেডিক্স',
    specialistCount: 'বিশেষজ্ঞ ডাক্তারগণ',
    feat1Title: 'রিয়েল-টাইম লাইভ কিউ টোকেন',
    feat1Desc: 'রোগীরা বাসা থেকেই ফোন দিয়ে লাইভ সিরিয়াল দেখতে পারেন। চেম্বারে অহেতুক ভিড় কমান এবং রোগীর সময় বাঁচান।',
    feat2Title: 'মাল্টি-চেম্বার ম্যানেজমেন্ট',
    feat2Desc: 'ধানমন্ডি, উত্তরা বা চট্টগ্রাম শহরের ভিন্ন ভিন্ন চেম্বার শিডিউল ও ফি (৳) একটি ফোন থেকেই সহজে নিয়ন্ত্রণ করুন।',
    feat3Title: 'বাংলাদেশি ২-কলাম ই-প্রেসক্রিপশন',
    feat3Desc: 'বাংলাদেশি অভিজ্ঞ ডাক্তারদের পছন্দের ২-কলাম প্যাড (C/C, O/E, Ix, Adv + Rx ১+০+১ নিয়ম) এবং ১-ক্লিকে A4 প্রিন্ট।',
    feat4Title: '১-ক্লিক টাকা (৳) বিলিং',
    feat4Desc: 'ক্যাশ, বিকাশ বা নগদ ফি কালেকশন রেকর্ড করুন, ডিসকাউন্ট দিন এবং সাথে সাথেই রসিদ বা ইনভয়েস প্রিন্ট করুন।',
    feat5Title: 'বিএমডিসি ও এনআইডি ভেরিফিকেশন',
    feat5Desc: 'ডাক্তারদের সুরক্ষা এবং রোগীদের আস্থার জন্য রেজিস্ট্রেশনের সময় বিএমডিসি সনদ ও এনআইডি বাধ্যতামূলকভাবে যাচাই করা হয়।',
    feat6Title: '১৫-মিনিট পেশেন্ট কনসেন্ট ইঞ্জিন',
    feat6Desc: 'রোগীর পূর্বের প্রেসক্রিপশন বা রিপোর্ট দেখতে OTP অনুমতি প্রয়োজন। রোগীর তথ্য শতভাগ গোপন ও নিরাপদ রাখা হয়।',
  },
};

const INITIAL_QUEUE_EN = [
  { token: 1, name: 'Md. Rahim Uddin', status: 'done' as const },
  { token: 2, name: 'Karim Ahmed', status: 'calling' as const },
  { token: 3, name: 'Sharmin Akter', status: 'waiting' as const },
  { token: 4, name: 'Abdur Rahman', status: 'waiting' as const },
];

const INITIAL_QUEUE_BN = [
  { token: 1, name: 'মোঃ রহিম উদ্দিন', status: 'done' as const },
  { token: 2, name: 'করিম আহমেদ', status: 'calling' as const },
  { token: 3, name: 'শারমিন আক্তার', status: 'waiting' as const },
  { token: 4, name: 'আব্দুর রহমান', status: 'waiting' as const },
];

export default function Home() {
  const [lang, setLang] = useState<'en' | 'bn'>('en');
  const [queue, setQueue] = useState(INITIAL_QUEUE_EN);

  // Real-time Database Statistics State
  const [dbStats, setDbStats] = useState<{
    doctors: number;
    patients: number;
    districts: number;
    uptime: string;
  }>({
    doctors: 0,
    patients: 0,
    districts: 0,
    uptime: '99.9%',
  });

  useEffect(() => {
    const saved = localStorage.getItem('chamberly_lang') as 'en' | 'bn';
    if (saved) {
      setLang(saved);
      setQueue(saved === 'bn' ? INITIAL_QUEUE_BN : INITIAL_QUEUE_EN);
    }

    // Fetch real-time DB stats from Neon PostgreSQL
    fetch('/api/landing/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setDbStats({
            doctors: data.doctors || 0,
            patients: data.patients || 0,
            districts: data.districts || 0,
            uptime: data.uptime || '99.9%',
          });
        }
      })
      .catch((err) => console.error('Error fetching real-time stats:', err));
  }, []);

  const toggleLanguage = () => {
    const next = lang === 'en' ? 'bn' : 'en';
    setLang(next);
    setQueue(next === 'bn' ? INITIAL_QUEUE_BN : INITIAL_QUEUE_EN);
    localStorage.setItem('chamberly_lang', next);
  };

  const t = translations[lang];

  const callNext = () => {
    setQueue((prev) => {
      const callingIdx = prev.findIndex((p) => p.status === 'calling');
      const waitingIdx = prev.findIndex((p) => p.status === 'waiting');
      const updated = [...prev];
      if (callingIdx !== -1) updated[callingIdx].status = 'done';
      if (waitingIdx !== -1) updated[waitingIdx].status = 'calling';
      return updated;
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] font-sans flex flex-col selection:bg-blue-600 selection:text-white">
      {/* ── Navbar ── */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center space-x-2.5">
            <div className="p-2 bg-blue-600 rounded-xl shadow-md shadow-blue-500/20">
              <Activity className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                {t.brandNamePrefix}<span className="text-blue-600">{t.brandNameAccent}</span>
              </span>
            </div>
          </Link>

          {/* Navigation links */}
          <nav className="hidden lg:flex items-center space-x-8 text-sm font-bold text-slate-600">
            <Link href="/" className="text-blue-600">
              {t.home}
            </Link>
            <a href="#features" className="hover:text-blue-600 transition-colors">
              {t.features}
            </a>
            <a href="#how-it-works" className="hover:text-blue-600 transition-colors">
              {t.howItWorks}
            </a>
            <a href="#contact" className="hover:text-blue-600 transition-colors">
              {t.contact}
            </a>
          </nav>

          {/* Right Action buttons */}
          <div className="flex items-center space-x-2 sm:space-x-3">
            <button
              onClick={toggleLanguage}
              className="flex items-center space-x-1 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-xl transition-colors cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-blue-600" />
              <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
            </button>

            <Link
              href="/login"
              className="text-xs sm:text-sm font-bold text-blue-600 hover:bg-blue-50 px-3.5 py-2.5 rounded-xl border border-blue-200 transition-all"
            >
              {t.signIn}
            </Link>

            <Link
              href="/register-patient"
              className="text-xs sm:text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl transition-all shadow-md shadow-blue-500/25"
            >
              {t.patientSignUp}
            </Link>
          </div>
        </div>
      </header>

      {/* ── Main Content ── */}
      <main className="flex-1">
        {/* ── Hero Section ── */}
        <section className="relative overflow-hidden py-12 sm:py-20 lg:py-24 px-4 sm:px-6 max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            {/* Left Column: Hero Text */}
            <div className="text-center lg:text-left space-y-6">
              {/* Soft Pill Badge */}
              <div className="inline-flex items-center space-x-2 bg-cyan-50 border border-cyan-200 px-4 py-1.5 rounded-full text-cyan-800 text-xs font-bold shadow-xs">
                <Sparkles className="h-4 w-4 text-cyan-600" />
                <span>{t.heroBadge}</span>
              </div>

              {/* Title */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight leading-[1.12]">
                {t.heroTitlePrefix}
                <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500 bg-clip-text text-transparent">
                  {t.heroTitleAccent}
                </span>
              </h1>

              {/* Subtitle */}
              <p className="text-base sm:text-lg text-slate-600 max-w-xl mx-auto lg:mx-0 leading-relaxed font-medium">
                {t.heroDesc}
              </p>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center lg:justify-start pt-2">
                <Link
                  href="/register-patient"
                  className="flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold px-8 py-4 rounded-2xl transition-all shadow-lg shadow-blue-500/30 group text-sm sm:text-base"
                >
                  <span>{t.bookAppointmentBtn}</span>
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </Link>

                <Link
                  href="/register-doctor"
                  className="flex items-center justify-center space-x-2 bg-white hover:bg-slate-50 text-blue-600 font-extrabold px-8 py-4 rounded-2xl border-2 border-blue-200 shadow-sm transition-all text-sm sm:text-base"
                >
                  <Stethoscope className="h-5 w-5" />
                  <span>{t.doctorSignUpBtn}</span>
                </Link>
              </div>

              {/* BMDC Verified Trust Note */}
              <div className="flex items-center justify-center lg:justify-start space-x-2 text-xs text-slate-600 font-semibold pt-2">
                <ShieldCheck className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
                <span>{t.bmdcNote}</span>
              </div>
            </div>

            {/* Right Column: Interactive Queue Preview */}
            <div className="relative">
              <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-3 h-3 rounded-full bg-emerald-500 animate-ping" />
                    <span className="text-sm font-extrabold text-slate-900">{t.liveQueueTitle}</span>
                  </div>
                  <span className="text-xs font-bold bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full border border-emerald-200">
                    {t.liveDemoBadge}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {queue.map((item) => (
                    <div
                      key={item.token}
                      className={`flex items-center justify-between p-3.5 rounded-2xl transition-all ${
                        item.status === 'calling'
                          ? 'bg-blue-50/90 border border-blue-300 shadow-xs'
                          : 'bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black ${
                            item.status === 'calling'
                              ? 'bg-blue-600 text-white shadow-md'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          #{lang === 'bn' ? item.token.toLocaleString('bn-BD') : item.token}
                        </span>
                        <span className="text-sm font-bold text-slate-900">{item.name}</span>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-3 py-1 rounded-full ${
                          item.status === 'calling'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : item.status === 'done'
                            ? 'bg-slate-200 text-slate-600'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.status === 'calling'
                          ? t.calling
                          : item.status === 'done'
                          ? t.done
                          : t.waiting}
                      </span>
                    </div>
                  ))}
                </div>

                <button
                  onClick={callNext}
                  className="w-full flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold py-3.5 rounded-2xl transition-all text-xs shadow-md shadow-blue-500/25 cursor-pointer"
                >
                  <Zap className="h-4 w-4" />
                  <span>{t.callNext}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Stat Counter Grid (Real-time DB Counts) */}
          <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4 bg-white border border-slate-200 p-6 sm:p-8 rounded-3xl shadow-xl">
            {[
              {
                value: dbStats.doctors > 0 ? `${dbStats.doctors.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB')}+` : (lang === 'bn' ? '১+' : '1+'),
                label: t.statDoctors,
                icon: ShieldCheck,
                color: 'text-blue-600 bg-blue-50',
              },
              {
                value: dbStats.patients > 0 ? `${dbStats.patients.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB')}+` : (lang === 'bn' ? '১+' : '1+'),
                label: t.statPatients,
                icon: Users,
                color: 'text-cyan-600 bg-cyan-50',
              },
              {
                value: dbStats.districts > 0 ? `${dbStats.districts.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB')}+` : (lang === 'bn' ? '১+' : '1+'),
                label: t.statDistricts,
                icon: MapPin,
                color: 'text-indigo-600 bg-indigo-50',
              },
              {
                value: dbStats.uptime || '99.9%',
                label: t.statUptime,
                icon: Activity,
                color: 'text-emerald-600 bg-emerald-50',
              },
            ].map((stat) => (
              <div key={stat.label} className="flex items-center space-x-3.5 p-2">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${stat.color}`}>
                  <stat.icon className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-base sm:text-lg font-black text-slate-900">{stat.value}</div>
                  <div className="text-xs text-slate-500 font-semibold">{stat.label}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Specialties Showcase ── */}
        <section className="py-12 sm:py-16 bg-white border-y border-slate-200 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto space-y-10">
            <div className="text-center space-y-3">
              <h2 className="text-2xl sm:text-4xl font-black text-slate-900">
                {t.specialtiesTitle}
              </h2>
              <p className="text-sm text-slate-600 max-w-xl mx-auto font-medium">
                {t.specialtiesSub}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { title: t.medicine, icon: Stethoscope, count: t.specialistCount, color: 'bg-blue-50 text-blue-600 border-blue-200' },
                { title: t.neurology, icon: Activity, count: t.specialistCount, color: 'bg-indigo-50 text-indigo-600 border-indigo-200' },
                { title: t.cardiology, icon: Activity, count: t.specialistCount, color: 'bg-rose-50 text-rose-600 border-rose-200' },
                { title: t.pediatrics, icon: Users, count: t.specialistCount, color: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
                { title: t.gynecology, icon: Award, count: t.specialistCount, color: 'bg-purple-50 text-purple-600 border-purple-200' },
                { title: t.orthopedics, icon: Building2, count: t.specialistCount, color: 'bg-amber-50 text-amber-600 border-amber-200' },
              ].map((spec) => (
                <div
                  key={spec.title}
                  className={`p-5 rounded-3xl border ${spec.color} text-center space-y-3 hover:scale-105 transition-all shadow-xs`}
                >
                  <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center mx-auto shadow-sm">
                    <spec.icon className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-sm font-black text-slate-900">{spec.title}</div>
                    <div className="text-[11px] font-semibold text-slate-500 mt-0.5">{spec.count}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── 6 Core Pillars (Features Grid) ── */}
        <section id="features" className="py-16 sm:py-24 px-4 sm:px-6 max-w-7xl mx-auto space-y-12">
          <div className="text-center space-y-4 max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900">
              {t.featuresTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 font-medium">
              {t.featuresSub}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: t.feat1Title,
                desc: t.feat1Desc,
                icon: Clock,
                color: 'text-blue-600 bg-blue-50',
              },
              {
                title: t.feat2Title,
                desc: t.feat2Desc,
                icon: Building2,
                color: 'text-indigo-600 bg-indigo-50',
              },
              {
                title: t.feat3Title,
                desc: t.feat3Desc,
                icon: FileText,
                color: 'text-purple-600 bg-purple-50',
              },
              {
                title: t.feat4Title,
                desc: t.feat4Desc,
                icon: CreditCard,
                color: 'text-emerald-600 bg-emerald-50',
              },
              {
                title: t.feat5Title,
                desc: t.feat5Desc,
                icon: ShieldCheck,
                color: 'text-amber-600 bg-amber-50',
              },
              {
                title: t.feat6Title,
                desc: t.feat6Desc,
                icon: Lock,
                color: 'text-rose-600 bg-rose-50',
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="bg-white border border-slate-200 p-8 rounded-3xl shadow-lg hover:border-blue-300 transition-all space-y-4"
              >
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${feat.color}`}>
                  <feat.icon className="h-7 w-7" />
                </div>
                <h3 className="text-lg font-black text-slate-900">{feat.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">{feat.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── How It Works Section ── */}
        <section id="how-it-works" className="py-16 bg-white border-t border-slate-200 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto space-y-12">
            <div className="text-center space-y-3">
              <h2 className="text-2xl sm:text-4xl font-black text-slate-900">{t.howTitle}</h2>
              <p className="text-sm text-slate-600 font-medium">{t.howSub}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
              {[
                {
                  num: '01',
                  title: t.step1Title,
                  desc: t.step1Desc,
                },
                {
                  num: '02',
                  title: t.step2Title,
                  desc: t.step2Desc,
                },
                {
                  num: '03',
                  title: t.step3Title,
                  desc: t.step3Desc,
                },
              ].map((step) => (
                <div key={step.num} className="bg-[#F8FAFC] border border-slate-200 p-8 rounded-3xl relative space-y-3">
                  <div className="text-3xl font-black text-blue-600">{step.num}</div>
                  <h3 className="text-lg font-black text-slate-900">{step.title}</h3>
                  <p className="text-xs text-slate-600 font-medium leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Official Contact Section ── */}
        <section id="contact" className="py-16 bg-[#F8FAFC] border-t border-slate-200 px-4 sm:px-6">
          <div className="max-w-4xl mx-auto text-center space-y-6">
            <h2 className="text-2xl sm:text-4xl font-black text-slate-900">{t.contactTitle}</h2>
            <p className="text-sm text-slate-600 max-w-xl mx-auto font-medium">{t.contactDesc}</p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto pt-4">
              <a
                href="tel:01903111002"
                className="flex flex-col items-center p-6 bg-white border border-slate-200 rounded-3xl hover:border-blue-400 hover:shadow-lg transition-all space-y-3"
              >
                <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md">
                  <Phone className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-xs text-slate-500 font-bold uppercase">{t.callLabel}</div>
                  <div className="text-sm font-black text-slate-900 mt-1">{t.supportNumber}</div>
                </div>
              </a>

              <a
                href="mailto:chamberlydoctor@gmail.com"
                className="flex flex-col items-center p-6 bg-white border border-slate-200 rounded-3xl hover:border-blue-400 hover:shadow-lg transition-all space-y-3"
              >
                <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md">
                  <Mail className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-xs text-slate-500 font-bold uppercase">{t.emailLabel}</div>
                  <div className="text-sm font-black text-slate-900 mt-1">{t.supportEmail}</div>
                </div>
              </a>

              <a
                href="https://wa.me/8801903111002"
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center p-6 bg-white border border-slate-200 rounded-3xl hover:border-emerald-400 hover:shadow-lg transition-all space-y-3"
              >
                <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md">
                  <MessageSquare className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-xs text-slate-500 font-bold uppercase">{t.whatsappLabel}</div>
                  <div className="text-sm font-black text-slate-900 mt-1">{t.supportNumber}</div>
                </div>
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-slate-200 bg-slate-900 text-slate-400 py-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6 text-xs font-semibold">
          <div className="flex items-center space-x-2 text-slate-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{t.bmdcBadge}</span>
          </div>

          <div>{t.madeIn}</div>

          <div className="flex items-center space-x-4">
            <Link href="/terms" className="hover:text-white transition-colors">
              {t.terms}
            </Link>
            <span>•</span>
            <Link href="/privacy" className="hover:text-white transition-colors">
              {t.privacy}
            </Link>
            <span>•</span>
            <span>
              © {new Date().getFullYear()} {t.footerText}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
