'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useLang } from '@/context/LanguageContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';
import { Activity, ChevronRight, MapPin, Stethoscope, Bell } from 'lucide-react';

interface Appointment {
  id: string;
  doctorSlug: string;
  doctorNameEn?: string | null;
  doctorNameBn?: string | null;
  doctorSpecialty: string;
  chamberNameEn: string | null;
  chamberNameBn: string | null;
  chamberAddressEn: string | null;
  chamberAddressBn: string | null;
  slotTime: string;
  status: string;
  currentTokenBeingSeen: number | null;
  delayMinutes: number;
  token: {
    id: string;
    tokenNumber: number;
    status: string;
  } | null;
}

const translations = {
  en: {
    title: 'Live Queue Tracker',
    subtitle: 'Real-time updates on which serial the doctor is currently seeing.',
    noBooking: 'No active serials or appointments for today.',
    yourTurn: 'YOUR TURN',
    nowServing: 'Now Serving',
    ahead: 'person(s) ahead of you',
    myToken: 'My Serial',
    trackBtn: 'Enter Tracker Room',
    passed: 'Serial Passed',
    notStarted: 'Queue has not started yet',
    delayed: 'Appointment delayed by',
    consultationDone: 'Consultation complete. Thank you!',
    skipped: 'You were skipped. Please check with the staff.',
  },
  bn: {
    title: 'লাইভ সিরিয়াল ট্র্যাকার',
    subtitle: 'ডাক্তার বর্তমানে কোন সিরিয়াল দেখছেন তার রিয়েল-টাইম আপডেট।',
    noBooking: 'আজকের জন্য কোনো সক্রিয় সিরিয়াল বা অ্যাপয়েন্টমেন্ট নেই।',
    yourTurn: 'আপনার সিরিয়াল এসেছে!',
    nowServing: 'এখন চলছে',
    ahead: 'জন আপনার আগে আছেন',
    myToken: 'আমার সিরিয়াল',
    trackBtn: 'ট্র্যাকার রুমে প্রবেশ করুন',
    passed: 'সিরিয়াল পার হয়ে গেছে',
    notStarted: 'সিরিয়াল ডাকা শুরু হয়নি',
    delayed: 'অ্যাপয়েন্টমেন্ট দেরি হয়েছে',
    consultationDone: 'পরামর্শ সম্পন্ন হয়েছে। ধন্যবাদ!',
    skipped: 'আপনার সিরিয়াল স্কিপ হয়েছে। স্টাফের সাথে যোগাযোগ করুন।',
  }
};

export default function LiveQueuePage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchLiveQueues() {
    try {
      const res = await fetch('/api/portal/live-queue?_t=' + Date.now(), { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setAppointments(data.liveQueues || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchLiveQueues();
    const interval = setInterval(fetchLiveQueues, 5000); // Poll every 5 seconds
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-2xl shadow-lg shadow-blue-500/20">
            <Activity className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">{t.title}</h1>
            <p className="text-sm sm:text-base text-slate-600 mt-1 font-medium">{t.subtitle}</p>
          </div>
        </div>
        {appointments.length > 0 && (
          <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 rounded-full border border-emerald-200 shadow-sm animate-pulse">
            <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full"></div>
            <span className="text-xs font-bold tracking-wide uppercase">Live Status</span>
          </div>
        )}
      </div>

      {loading && appointments.length === 0 ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="h-64 rounded-3xl bg-slate-100 border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : appointments.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-32 px-4 text-center bg-white/40 backdrop-blur-md rounded-[2.5rem] border border-white/60 shadow-xl shadow-slate-200/50">
          <div className="h-20 w-20 bg-slate-100 rounded-full flex items-center justify-center mb-6">
            <Activity className="h-10 w-10 text-slate-500" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 mb-2">{t.noBooking}</h3>
          <p className="text-slate-600 max-w-sm mb-8">
            {lang === 'en' 
              ? 'Please book an appointment from the directory to track your live queue status here.' 
              : 'লাইভ সিরিয়াল ট্র্যাকিং দেখতে দয়া করে ডিরেক্টরি থেকে অ্যাপয়েন্টমেন্ট বুক করুন।'}
          </p>
          <Link
            href="/portal"
            className="px-6 py-3 bg-blue-600 text-white font-bold rounded-xl shadow-md hover:bg-blue-700 hover:-translate-y-0.5 transition-all"
          >
            {lang === 'en' ? 'Find Doctors' : 'ডাক্তার খুঁজুন'}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {appointments.map((app) => {
            const tokenStatus = app.token?.status;
            const isMyTurn = app.currentTokenBeingSeen === app.token?.tokenNumber;
            const isPassed = app.currentTokenBeingSeen && app.token && app.currentTokenBeingSeen > app.token.tokenNumber;
            const isConsultationDone = tokenStatus === 'completed';
            const isSkipped = tokenStatus === 'skipped';
            const aheadCount = app.token && app.currentTokenBeingSeen ? app.token.tokenNumber - app.currentTokenBeingSeen : 0;
            
            return (
              <div
                key={app.id}
                className={`group rounded-[2rem] p-6 sm:p-8 flex flex-col justify-between transition-all duration-500 relative overflow-hidden backdrop-blur-xl border ${
                  isConsultationDone
                    ? 'bg-gradient-to-br from-emerald-50 to-white border-emerald-200 shadow-xl shadow-emerald-100/50'
                    : isSkipped
                    ? 'bg-gradient-to-br from-amber-50 to-white border-amber-200 shadow-xl shadow-amber-100/50'
                    : isMyTurn
                    ? 'bg-gradient-to-br from-blue-600 via-indigo-600 to-blue-700 border-blue-400 shadow-2xl shadow-blue-600/40 text-white transform hover:-translate-y-1'
                    : 'bg-white/70 border-white shadow-xl shadow-slate-200/50 hover:shadow-2xl hover:shadow-slate-200/60'
                }`}
              >
                {/* Background decorative elements */}
                {isMyTurn ? (
                  <>
                    <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>
                    <div className="absolute inset-0 bg-blue-400/10 animate-pulse pointer-events-none"></div>
                  </>
                ) : (
                  <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50 opacity-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>
                )}
                
                {/* Delay Banner */}
                {app.delayMinutes > 0 && (
                  <div className="relative z-10 mb-4 px-4 py-2.5 bg-red-50/90 text-red-600 rounded-xl border border-red-200 shadow-sm text-sm font-bold flex items-center gap-2">
                    <Bell className="h-4 w-4 shrink-0 animate-[ringing_2s_ease-in-out_infinite]" />
                    <span>
                      {lang === 'en' 
                        ? `${t.delayed} ${app.delayMinutes} mins` 
                        : `${t.delayed} ${formatDigitsByLanguage(app.delayMinutes, lang)} মিনিট`}
                    </span>
                  </div>
                )}

                {/* Header: Doctor Info */}
                <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start mb-8 gap-4">
                  <div>
                    <h2 className={`text-xl sm:text-2xl font-extrabold leading-tight ${
                      isMyTurn ? 'text-white' 
                      : isConsultationDone ? 'text-emerald-800'
                      : isSkipped ? 'text-amber-800'
                      : 'text-slate-900'
                    }`}>
                      {lang === 'en' ? (app.doctorNameEn || app.doctorSlug) : (app.doctorNameBn || app.doctorNameEn || app.doctorSlug)}
                    </h2>
                    <div className={`flex items-center gap-1.5 mt-2 text-sm font-medium ${
                      isMyTurn ? 'text-blue-200'
                      : isConsultationDone ? 'text-emerald-600'
                      : isSkipped ? 'text-amber-600'
                      : 'text-blue-600'
                    }`}>
                      <Stethoscope className="h-4 w-4 shrink-0" />
                      <span>{app.doctorSpecialty}</span>
                    </div>
                    <div className={`flex items-start gap-1.5 mt-1.5 text-xs font-medium ${
                      isMyTurn ? 'text-indigo-200'
                      : isConsultationDone ? 'text-emerald-500'
                      : isSkipped ? 'text-amber-500'
                      : 'text-slate-500'
                    }`}>
                      <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span className="line-clamp-1">{lang === 'en' ? app.chamberNameEn : app.chamberNameBn}</span>
                    </div>
                  </div>
                  
                  {isMyTurn && (
                    <div className="shrink-0 flex items-center gap-1.5 bg-white/20 text-white px-3 py-1.5 rounded-full border border-white/20 shadow-inner backdrop-blur-md">
                      <Bell className="h-3.5 w-3.5 animate-bounce" />
                      <span className="text-[11px] font-bold tracking-widest uppercase">{t.yourTurn}</span>
                    </div>
                  )}
                </div>

                {/* Queue Status Blocks — hidden when consultation is done or skipped */}
                {!isConsultationDone && !isSkipped && (
                  <div className="relative z-10 flex flex-col sm:flex-row gap-4 mb-8">
                    {/* Now Serving */}
                    <div className={`flex-1 rounded-3xl p-5 flex flex-col items-center justify-center border transition-all ${
                      isMyTurn 
                        ? 'bg-white/10 border-white/20 backdrop-blur-md' 
                        : 'bg-slate-50/80 border-slate-200/80 group-hover:bg-slate-100/80'
                    }`}>
                      <span className={`text-[10px] sm:text-xs font-bold uppercase tracking-widest mb-1.5 ${isMyTurn ? 'text-blue-200' : 'text-slate-500'}`}>
                        {t.nowServing}
                      </span>
                      <span className={`text-5xl sm:text-6xl font-extrabold font-mono tracking-tighter ${isMyTurn ? 'text-white drop-shadow-md' : 'text-slate-900'}`}>
                        {app.currentTokenBeingSeen ? `#${formatDigitsByLanguage(app.currentTokenBeingSeen, lang)}` : '--'}
                      </span>
                    </div>

                    {/* My Serial */}
                    <div className={`flex-1 rounded-3xl p-5 flex flex-col items-center justify-center border transition-all ${
                      isMyTurn 
                        ? 'bg-white/20 border-white/30 backdrop-blur-md shadow-inner' 
                        : 'bg-blue-50/50 border-blue-100/50'
                    }`}>
                      <span className={`text-[10px] sm:text-xs font-bold uppercase tracking-widest mb-1.5 ${isMyTurn ? 'text-white' : 'text-blue-600'}`}>
                        {t.myToken}
                      </span>
                      <span className={`text-5xl sm:text-6xl font-extrabold font-mono tracking-tighter ${isMyTurn ? 'text-white drop-shadow-lg' : 'text-blue-600'}`}>
                        #{formatDigitsByLanguage(app.token!.tokenNumber, lang)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Consultation Done State */}
                {isConsultationDone && (
                  <div className="relative z-10 flex flex-col items-center justify-center py-8 mb-8 gap-3">
                    <div className="w-16 h-16 rounded-full bg-emerald-100 border-2 border-emerald-300 flex items-center justify-center">
                      <svg className="w-8 h-8 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <p className="text-sm font-bold text-emerald-700 text-center">{t.consultationDone}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-emerald-600 font-semibold">{t.myToken}:</span>
                      <span className="text-lg font-extrabold font-mono text-emerald-700">#{formatDigitsByLanguage(app.token!.tokenNumber, lang)}</span>
                    </div>
                  </div>
                )}

                {/* Skipped State */}
                {isSkipped && (
                  <div className="relative z-10 flex flex-col items-center justify-center py-8 mb-8 gap-3">
                    <div className="w-16 h-16 rounded-full bg-amber-100 border-2 border-amber-300 flex items-center justify-center">
                      <svg className="w-8 h-8 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <p className="text-sm font-bold text-amber-700 text-center">{t.skipped}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-amber-600 font-semibold">{t.myToken}:</span>
                      <span className="text-lg font-extrabold font-mono text-amber-700">#{formatDigitsByLanguage(app.token!.tokenNumber, lang)}</span>
                    </div>
                  </div>
                )}

                {/* Footer: Status & Action */}
                <div className={`relative z-10 flex items-center justify-between mt-auto pt-5 border-t ${
                  isMyTurn ? 'border-white/20' 
                  : isConsultationDone ? 'border-emerald-200'
                  : isSkipped ? 'border-amber-200'
                  : 'border-slate-100'
                }`}>
                  <div className="flex-1 pr-4">
                    {isConsultationDone ? (
                      <span className="text-sm font-semibold text-emerald-600">
                        {lang === 'en' ? 'Visit completed today.' : 'আজকের পরামর্শ সম্পন্ন।'}
                      </span>
                    ) : isSkipped ? (
                      <span className="text-sm font-semibold text-amber-600">
                        {lang === 'en' ? 'Please contact the chamber staff.' : 'চেম্বার স্টাফের সাথে যোগাযোগ করুন।'}
                      </span>
                    ) : isMyTurn ? (
                      <span className="text-sm font-extrabold text-white animate-pulse">
                        {lang === 'en' ? 'Please proceed to the doctor\'s room.' : 'দয়া করে ডাক্তারের কক্ষে প্রবেশ করুন।'}
                      </span>
                    ) : isPassed ? (
                      <span className="text-sm font-bold text-red-500">{t.passed}</span>
                    ) : app.currentTokenBeingSeen && aheadCount > 0 ? (
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-slate-600">
                          <strong className="text-slate-900 font-extrabold text-lg mr-1.5">{formatDigitsByLanguage(aheadCount, lang)}</strong> 
                          {t.ahead}
                        </span>
                      </div>
                    ) : (
                      <span className="text-sm font-medium text-slate-500">{t.notStarted}</span>
                    )}
                  </div>
                  
                  <Link
                    href={`/portal/appointment/${app.id}`}
                    className={`flex items-center justify-center gap-2 text-sm font-bold px-6 py-3 rounded-2xl transition-all shadow-sm ${
                      isMyTurn 
                        ? 'bg-white text-blue-600 hover:bg-blue-50 hover:shadow-lg hover:-translate-y-0.5' 
                        : 'bg-slate-900 text-white hover:bg-slate-800 hover:shadow-lg hover:-translate-y-0.5'
                    }`}
                  >
                    <span>{t.trackBtn}</span>
                    <ChevronRight className="h-4 w-4 shrink-0" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
