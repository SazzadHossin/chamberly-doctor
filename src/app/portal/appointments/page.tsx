'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useLang } from '@/context/LanguageContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';
import {
  Calendar,
  User,
  Users,
  Clock,
  MapPin,
  ChevronRight,
  RefreshCw,
  BadgeCheck,
  Activity,
  AlertCircle,
  CheckCircle2,
  XCircle,
  UserRound,
} from 'lucide-react';

interface Appointment {
  id: string;
  doctorSlug: string;
  doctorNameEn?: string | null;
  doctorNameBn?: string | null;
  doctorSpecialty: string;
  doctorPhotoUrl?: string | null;
  chamberNameEn: string | null;
  chamberNameBn: string | null;
  chamberAddressEn: string | null;
  chamberAddressBn: string | null;
  slotTime: string;
  status: string;
  serialNumber: number | null;
  visitType: string | null;
  isForFamilyMember: boolean;
  patientName: string | null;
  familyRelationship: string | null;
  currentTokenBeingSeen: number | null;
  token: { id: string; tokenNumber: number; status: string } | null;
  billing: { total: number; status: string } | null;
}

const translations = {
  en: {
    title: 'My Appointments',
    subtitle: 'View and track all your upcoming visits — for you and your family.',
    noBooking: 'No appointments found.',
    noBookingDesc: 'Book an appointment from the Find Doctors section.',
    confirmed: 'Scheduled',
    completed: 'Completed',
    cancelled: 'Cancelled',
    no_show: 'No Show',
    scheduled: 'Scheduled',
    waiting: 'Waiting',
    seeing_doctor: 'In Chamber',
    in_chamber: 'In Chamber',
    skipped: 'Skipped',
    yourTurn: 'YOUR TURN!',
    nowServing: 'Now Serving',
    ahead: 'ahead of you',
    token: 'Token',
    serial: 'Serial',
    status: 'Status',
    trackBtn: 'Track Queue',
    refresh: 'Refresh',
    firstVisit: 'First Visit',
    followUp: 'Follow-up',
    forSelf: 'For You',
    forFamily: 'Family',
    chamber: 'Chamber',
    address: 'Address',
    billing: 'Fee',
  },
  bn: {
    title: 'আমার অ্যাপয়েন্টমেন্ট',
    subtitle: 'আপনার এবং আপনার পরিবারের সকল অ্যাপয়েন্টমেন্ট দেখুন ও ট্র্যাক করুন।',
    noBooking: 'কোনো অ্যাপয়েন্টমেন্ট পাওয়া যায়নি।',
    noBookingDesc: 'ডাক্তার খুঁজুন পেজ থেকে অ্যাপয়েন্টমেন্ট নিন।',
    confirmed: 'নির্ধারিত',
    completed: 'সম্পন্ন',
    cancelled: 'বাতিল',
    no_show: 'উপস্থিত হননি',
    scheduled: 'নির্ধারিত',
    waiting: 'অপেক্ষমাণ',
    seeing_doctor: 'চেম্বারে আছেন',
    in_chamber: 'চেম্বারে আছেন',
    skipped: 'বাদ দেওয়া হয়েছে',
    yourTurn: 'আপনার পালা!',
    nowServing: 'এখন চলছে',
    ahead: 'জন আগে আছেন',
    token: 'টোকেন',
    serial: 'সিরিয়াল',
    status: 'স্ট্যাটাস',
    trackBtn: 'সিরিয়াল ট্র্যাক',
    refresh: 'রিফ্রেশ',
    firstVisit: 'নতুন রোগী',
    followUp: 'পুরাতন রোগী',
    forSelf: 'নিজের জন্য',
    forFamily: 'পরিবার',
    chamber: 'চেম্বার',
    address: 'ঠিকানা',
    billing: 'ফি',
  },
};

function getStatusStyle(status: string) {
  switch (status) {
    case 'scheduled':
    case 'confirmed':
      return {
        bg: 'bg-blue-50 border-blue-200',
        dot: 'bg-blue-500',
        text: 'text-blue-700',
        icon: <BadgeCheck className="h-3.5 w-3.5 text-blue-500" />,
      };
    case 'completed':
      return {
        bg: 'bg-emerald-50 border-emerald-200',
        dot: 'bg-emerald-500',
        text: 'text-emerald-700',
        icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />,
      };
    case 'cancelled':
      return {
        bg: 'bg-red-50 border-red-200',
        dot: 'bg-red-500',
        text: 'text-red-700',
        icon: <XCircle className="h-3.5 w-3.5 text-red-500" />,
      };
    case 'no_show':
      return {
        bg: 'bg-slate-100 border-slate-300',
        dot: 'bg-slate-500',
        text: 'text-slate-600',
        icon: <AlertCircle className="h-3.5 w-3.5 text-slate-500" />,
      };
    default:
      return {
        bg: 'bg-slate-100 border-slate-200',
        dot: 'bg-slate-400',
        text: 'text-slate-600',
        icon: <AlertCircle className="h-3.5 w-3.5 text-slate-400" />,
      };
  }
}

export default function AppointmentsPage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [activeTab, setActiveTab] = useState<'upcoming' | 'history'>('upcoming');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAppointments = useCallback(async (showRefreshing = false) => {
    if (showRefreshing) setRefreshing(true);
    try {
      const res = await fetch('/api/portal/appointments', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to fetch bookings');
      const data = await res.json();
      setAppointments(data.appointments || []);
      setError(null);
    } catch {
      setError(lang === 'en' ? 'Failed to load appointments.' : 'অ্যাপয়েন্টমেন্ট লোড করতে ব্যর্থ।');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [lang]);

  useEffect(() => {
    fetchAppointments();
    const interval = setInterval(() => fetchAppointments(), 15000);
    return () => clearInterval(interval);
  }, [fetchAppointments]);

  function formatDate(isoString: string) {
    const d = new Date(isoString);
    const locale = lang === 'bn' ? 'bn-BD' : 'en-US';
    return formatDigitsByLanguage(
      d.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
      lang
    );
  }

  // Group appointments: upcoming first, then past
  const upcoming = appointments.filter(
    (a) => ['scheduled', 'confirmed'].includes(a.status)
  );
  const past = appointments.filter(
    (a) => !['scheduled', 'confirmed'].includes(a.status)
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Calendar className="h-6 w-6 text-blue-600" />
            {t.title}
          </h1>
          <p className="text-sm text-slate-500 mt-1">{t.subtitle}</p>
        </div>
        <button
          onClick={() => fetchAppointments(true)}
          disabled={refreshing}
          className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-all shrink-0 shadow-sm"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {t.refresh}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Tabs UI */}
      {!loading && appointments.length > 0 && (
        <div className="flex bg-slate-100/80 p-1.5 rounded-xl w-fit border border-slate-200 shadow-inner">
          <button
            onClick={() => setActiveTab('upcoming')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
              activeTab === 'upcoming'
                ? 'bg-white text-blue-600 shadow-sm border border-slate-200/50'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            {lang === 'en' ? 'Upcoming' : 'আসন্ন'}
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${activeTab === 'upcoming' ? 'bg-blue-100 text-blue-700' : 'bg-slate-200 text-slate-500'}`}>
              {formatDigitsByLanguage(upcoming.length, lang)}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
              activeTab === 'history'
                ? 'bg-white text-blue-600 shadow-sm border border-slate-200/50'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            {lang === 'en' ? 'History' : 'হিস্ট্রি'}
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${activeTab === 'history' ? 'bg-blue-100 text-blue-700' : 'bg-slate-200 text-slate-500'}`}>
              {formatDigitsByLanguage(past.length, lang)}
            </span>
          </button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && appointments.length === 0 ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-36 rounded-2xl bg-slate-100 animate-pulse border border-slate-200" />
          ))}
        </div>
      ) : appointments.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-2xl border border-dashed border-slate-200 shadow-sm">
          <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Calendar className="h-8 w-8 text-slate-400" />
          </div>
          <p className="text-base font-bold text-slate-700">{t.noBooking}</p>
          <p className="text-sm text-slate-500 mt-1">{t.noBookingDesc}</p>
          <Link
            href="/portal"
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold rounded-xl transition-all shadow-lg shadow-blue-500/20"
          >
            {lang === 'en' ? 'Find Doctors' : 'ডাক্তার খুঁজুন'}
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Upcoming Tab */}
          {activeTab === 'upcoming' && (
            upcoming.length > 0 ? (
              <div className="space-y-3">
                {upcoming.map((app) => (
                  <AppointmentCard key={app.id} app={app} t={t} lang={lang} formatDate={formatDate} />
                ))}
              </div>
            ) : (
              <div className="py-16 text-center bg-white rounded-2xl border border-dashed border-slate-200 shadow-sm">
                <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Calendar className="h-6 w-6 text-slate-400" />
                </div>
                <p className="text-sm font-bold text-slate-700">
                  {lang === 'en' ? 'No upcoming appointments.' : 'কোনো আসন্ন অ্যাপয়েন্টমেন্ট নেই।'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {lang === 'en' ? 'Check your history tab for past bookings.' : 'আপনার পূর্বের বুকিংগুলো হিস্ট্রি ট্যাবে দেখতে পারেন।'}
                </p>
              </div>
            )
          )}

          {/* History Tab */}
          {activeTab === 'history' && (
            past.length > 0 ? (
              <div className="space-y-3">
                {past.map((app) => (
                  <AppointmentCard key={app.id} app={app} t={t} lang={lang} formatDate={formatDate} isPast />
                ))}
              </div>
            ) : (
              <div className="py-16 text-center bg-white rounded-2xl border border-dashed border-slate-200 shadow-sm">
                <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Activity className="h-6 w-6 text-slate-400" />
                </div>
                <p className="text-sm font-bold text-slate-700">
                  {lang === 'en' ? 'No past appointments.' : 'কোনো পূর্বের অ্যাপয়েন্টমেন্ট নেই।'}
                </p>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

function AppointmentCard({
  app,
  t,
  lang,
  formatDate,
  isPast = false,
}: {
  app: Appointment;
  t: typeof translations['en'];
  lang: 'en' | 'bn';
  formatDate: (s: string) => string;
  isPast?: boolean;
}) {
  const statusStyle = getStatusStyle(app.status);
  const doctorName =
    lang === 'bn'
      ? app.doctorNameBn || app.doctorNameEn
      : app.doctorNameEn || app.doctorNameBn;

  const chamberName = lang === 'bn' ? app.chamberNameBn : app.chamberNameEn;
  const chamberAddr = lang === 'bn' ? app.chamberAddressBn : app.chamberAddressEn;

  const statusLabel =
    t[app.status as keyof typeof t] ||
    app.status;

  // Queue position indicator
  const showQueue =
    app.token && (app.status === 'scheduled' || app.status === 'confirmed');

  let aheadCount: number | null = null;
  if (showQueue && app.currentTokenBeingSeen != null && app.token) {
    aheadCount = app.token.tokenNumber - app.currentTokenBeingSeen;
    if (aheadCount < 0) aheadCount = 0;
  }

  return (
    <div
      className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-all hover:shadow-md ${
        isPast ? 'opacity-75 border-slate-200' : 'border-slate-200'
      }`}
    >
      {/* Top accent line by status */}
      <div
        className={`h-1 w-full ${
          app.status === 'completed'
            ? 'bg-emerald-400'
            : app.status === 'cancelled'
            ? 'bg-red-400'
            : app.status === 'no_show'
            ? 'bg-slate-400'
            : 'bg-gradient-to-r from-blue-500 to-indigo-500'
        }`}
      />

      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          {/* Left: Doctor Info */}
          <div className="flex items-start gap-3 min-w-0">
            {/* Avatar */}
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 border border-blue-200/50 flex items-center justify-center shrink-0 overflow-hidden">
              {app.doctorPhotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={app.doctorPhotoUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <User className="h-5 w-5 text-blue-500" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="text-sm font-extrabold text-slate-900 truncate">
                  {doctorName
                    ? `Dr. ${doctorName}`
                    : lang === 'en'
                    ? 'Doctor'
                    : 'ডাক্তার'}
                </h3>
                {/* For whom badge */}
                {app.isForFamilyMember && app.patientName ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-purple-50 text-purple-600 border border-purple-200">
                    <Users className="h-2.5 w-2.5" />
                    {app.patientName}
                    {app.familyRelationship ? ` (${app.familyRelationship})` : ''}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-50 text-blue-600 border border-blue-200">
                    <UserRound className="h-2.5 w-2.5" />
                    {t.forSelf}
                  </span>
                )}
              </div>

              <p className="text-[11px] text-blue-500 font-semibold mt-0.5 truncate">
                {app.doctorSpecialty}
              </p>

              {/* Date & Time */}
              <div className="flex items-center gap-1.5 mt-1.5">
                <Clock className="h-3 w-3 text-slate-500 shrink-0" />
                <span className="text-[11px] font-semibold text-slate-700">{formatDate(app.slotTime)}</span>
              </div>

              {/* Chamber */}
              {chamberName && (
                <div className="flex items-start gap-1.5 mt-0.5">
                  <MapPin className="h-3 w-3 text-slate-500 shrink-0 mt-0.5" />
                  <span className="text-[11px] text-slate-600 truncate">
                    {chamberName}
                    {chamberAddr ? ` · ${chamberAddr}` : ''}
                  </span>
                </div>
              )}

              {/* Visit Type */}
              {app.visitType && (
                <span className={`mt-1.5 inline-flex text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                  app.visitType === 'follow_up'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-teal-50 text-teal-700 border-teal-200'
                }`}>
                  {app.visitType === 'follow_up' ? t.followUp : t.firstVisit}
                </span>
              )}
            </div>
          </div>

          {/* Right: Serial Token */}
          {app.serialNumber != null && (
            <div className="shrink-0 flex flex-col items-center">
              <div className={`w-14 h-14 rounded-xl flex flex-col items-center justify-center border shadow-sm ${
                app.status === 'cancelled' || app.status === 'no_show'
                  ? 'bg-slate-50 border-slate-200'
                  : 'bg-blue-50 border-blue-200'
              }`}>
                <span className={`text-[8px] font-extrabold uppercase tracking-widest ${
                  app.status === 'cancelled' ? 'text-slate-500' : 'text-blue-600'
                }`}>
                  {t.serial}
                </span>
                <span className={`text-lg font-black leading-none ${
                  app.status === 'cancelled' ? 'text-slate-600' : 'text-blue-700'
                }`}>
                  {formatDigitsByLanguage(app.serialNumber, lang)}
                </span>
              </div>
              {/* Billing */}
              {app.billing && (
                <span className="mt-1 text-[9px] font-bold text-slate-600">
                  ৳{formatDigitsByLanguage(app.billing.total, lang)}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Queue Tracker */}
        {showQueue && app.token && (
          <div className="mt-3 p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <span className="text-[11px] font-semibold text-slate-700">
              {app.currentTokenBeingSeen != null && app.currentTokenBeingSeen > 0 ? (
                app.currentTokenBeingSeen >= app.token.tokenNumber ? (
                  <span className="text-emerald-600 font-extrabold animate-pulse">{t.yourTurn}</span>
                ) : (
                  <>
                    {t.nowServing}:{' '}
                    <strong className="text-slate-900">
                      #{formatDigitsByLanguage(app.currentTokenBeingSeen, lang)}
                    </strong>
                    {aheadCount != null && aheadCount > 0 && (
                      <>
                        <span className="text-slate-500 mx-1">·</span>
                        <strong className="text-blue-600">
                          {formatDigitsByLanguage(aheadCount, lang)}
                        </strong>{' '}
                        {t.ahead}
                      </>
                    )}
                  </>
                )
              ) : (
                <span className="text-slate-600">
                  {lang === 'en' ? 'Queue not started yet' : 'সিরিয়াল ডাকা শুরু হয়নি'}
                </span>
              )}
            </span>
          </div>
        )}

        {/* Footer */}
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          {/* Status badge */}
          <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold ${statusStyle.bg} ${statusStyle.text}`}>
            {statusStyle.icon}
            {String(statusLabel)}
          </div>

          {/* Track button - only for active appointments */}
          {(app.status === 'scheduled' || app.status === 'confirmed') && app.token && (
            <Link
              href={`/portal/appointment/${app.id}`}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold rounded-xl transition-all shadow-sm shadow-blue-500/20"
            >
              <Activity className="h-3 w-3" />
              {t.trackBtn}
              <ChevronRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
