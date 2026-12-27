'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Users,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Building2,
  FileText,
  CreditCard,
  ArrowRight,
  MapPin,
  Clock,
  Sparkles,
  TrendingUp,
  Check,
  Activity,
  UserCheck,
  Headphones,
} from 'lucide-react';
import { useLang, useTranslation } from '@/context/LanguageContext';
import { useAssistantDoctor } from '@/context/AssistantDoctorContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';
import { fetchAuthPayload, AuthPayload } from '@/lib/auth-client';
import { NotificationBell } from '@/components/ui/NotificationBell';

interface ChamberSummary {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  scheduleTime: string;
  isScheduledToday: boolean;
  totalToday: number;
  completedToday: number;
  pendingToday: number;
}

interface StatsData {
  user?: {
    nameEn: string;
    nameBn: string;
  };
  doctor?: {
    nameEn: string;
    nameBn: string;
  };
  permissions?: {
    can_manage_queue?: boolean;
    can_manage_appointments?: boolean;
    can_collect_billing?: boolean;
    can_edit_chamber?: boolean;
    can_manage_support?: boolean;
    can_view_reports?: boolean;
  };
  role?: string;
  today: {
    total: number;
    completed: number;
    pending: number;
    revenue: number;
    firstVisitCount?: number;
    followUpCount?: number;
  };
  chambersSummary?: ChamberSummary[];
  month: {
    revenue: number;
    appointments: number;
  };
}

export default function DashboardPage() {
  const { lang } = useLang();
  const { selectedDoctorId } = useAssistantDoctor();
  const { t } = useTranslation();
  const [data, setData] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<AuthPayload | null>(null);
  const [showToast, setShowToast] = useState(false);

  async function fetchStats(isManual = false) {
    if (isManual || !data) setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/dashboard/stats${selectedDoctorId ? '?doctorId=' + selectedDoctorId : ''}`,
        { cache: 'no-store' }
      );
      if (!res.ok) {
        let errMessage = 'Failed to load dashboard statistics';
        try {
          const errData = await res.json();
          errMessage = errData?.error || errMessage;
        } catch {}
        throw new Error(errMessage);
      }
      const stats = await res.json();
      setData(stats);
      if (isManual) {
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchStats();
    fetchAuthPayload().then(setUser);

    // Auto-refresh every 10 seconds for seamless real-time live database synchronization
    const interval = setInterval(() => {
      fetchStats(false);
    }, 10000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDoctorId]);

  const isAssistant = user?.role === 'assistant' || data?.role === 'assistant';
  const assistantPerms = data?.permissions;
  const canCollectBilling = isAssistant ? !!assistantPerms?.can_collect_billing : true;
  const canManageQueue = isAssistant ? !!assistantPerms?.can_manage_queue : true;
  const canManageAppointments = isAssistant ? !!assistantPerms?.can_manage_appointments : true;
  const canEditChamber = isAssistant ? !!assistantPerms?.can_edit_chamber : true;
  const canManageSupport = isAssistant ? !!assistantPerms?.can_manage_support : true;

  const assistantNameEn = (user as any)?.nameEn || user?.name || data?.user?.nameEn || '';
  const assistantNameBn = (user as any)?.nameBn || (user as any)?.full_name_bn || data?.user?.nameBn || assistantNameEn;
  const assistantRawName = lang === 'bn' ? (assistantNameBn || assistantNameEn) : (assistantNameEn || assistantNameBn);
  const cleanAssistantName = assistantRawName || (lang === 'bn' ? 'সহকারী' : 'Assistant');

  const doctorNameEn = data?.doctor?.nameEn || '';
  const doctorNameBn = data?.doctor?.nameBn || doctorNameEn;
  const doctorDisplayName = lang === 'bn' ? (doctorNameBn || doctorNameEn) : (doctorNameEn || doctorNameBn);
  const cleanDoctorName = doctorDisplayName ? doctorDisplayName.replace(/^Dr\.\s*/i, '').replace(/^ডা\.\s*/, '') : '';

  const doctorRawName = lang === 'bn'
    ? data?.user?.nameBn || (user as any)?.nameBn || data?.user?.nameEn || user?.name || ''
    : data?.user?.nameEn || (user as any)?.nameEn || data?.user?.nameBn || user?.name || '';
  const cleanDoctorSelfName = doctorRawName.replace(/^Dr\.\s*/i, '').replace(/^ডা\.\s*/, '') || (lang === 'bn' ? 'ডাক্তার' : 'Doctor');

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (lang === 'bn') {
      if (hour < 12) return 'শুভ সকাল';
      if (hour < 17) return 'শুভ দুপুর';
      if (hour < 20) return 'শুভ সন্ধ্যা';
      return 'শুভ রাত্রি';
    } else {
      if (hour < 12) return 'Good Morning';
      if (hour < 17) return 'Good Afternoon';
      if (hour < 20) return 'Good Evening';
      return 'Good Night';
    }
  };

  const welcomeText = isAssistant
    ? `${getGreeting()}, ${cleanAssistantName}`
    : lang === 'en'
    ? `${getGreeting()}, Dr. ${cleanDoctorSelfName}`
    : `${getGreeting()}, ডা. ${cleanDoctorSelfName}`;

  const firstVisitCount = data?.today?.firstVisitCount ?? 0;
  const followUpCount = data?.today?.followUpCount ?? 0;
  const totalVisitedToday = firstVisitCount + followUpCount;
  const firstVisitPct = totalVisitedToday > 0 ? Math.round((firstVisitCount / totalVisitedToday) * 100) : 50;

  const assistantShortcuts = [
    canManageQueue && {
      href: '/dashboard/queue',
      titleBn: 'লাইভ কিউ বোর্ড',
      titleEn: 'Live Queue Board',
      descBn: 'সিরিয়াল কল ও রিয়েল-টাইম ট্র্যাকিং',
      descEn: 'Call next patient in queue',
      icon: Users,
      bgIcon: 'bg-amber-100/80 text-amber-600 group-hover:bg-amber-600 group-hover:text-white',
      borderHover: 'hover:border-amber-400 hover:bg-amber-50/40',
      textHover: 'group-hover:text-amber-600',
      arrowHover: 'group-hover:text-amber-600',
    },
    canManageAppointments && {
      href: '/dashboard/appointments',
      titleBn: 'সিরিয়াল ও অ্যাপয়েন্টমেন্ট',
      titleEn: 'Serials & Bookings',
      descBn: 'নতুন সিরিয়াল বুকিং ও শিডিউল',
      descEn: 'Book appointments & manage slots',
      icon: Calendar,
      bgIcon: 'bg-blue-100/80 text-blue-600 group-hover:bg-blue-600 group-hover:text-white',
      borderHover: 'hover:border-blue-400 hover:bg-blue-50/40',
      textHover: 'group-hover:text-blue-600',
      arrowHover: 'group-hover:text-blue-600',
    },
    canManageAppointments && {
      href: '/dashboard/patients',
      titleBn: 'রোগীর তালিকা ও ডিরেক্টরি',
      titleEn: 'Patient Directory',
      descBn: 'রোগীর বিস্তারিত ও সিরিয়াল ইতিহাস',
      descEn: 'View patient records & history',
      icon: UserCheck,
      bgIcon: 'bg-emerald-100/80 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white',
      borderHover: 'hover:border-emerald-400 hover:bg-emerald-50/40',
      textHover: 'group-hover:text-emerald-600',
      arrowHover: 'group-hover:text-emerald-600',
    },
    canCollectBilling && {
      href: '/dashboard/billing',
      titleBn: 'ফি ও বিল কালেকশন',
      titleEn: 'Fee Billing & Receipts',
      descBn: 'কনসালটেশন ফি ও ইনভয়েস',
      descEn: 'Collect fees and print receipt',
      icon: CreditCard,
      bgIcon: 'bg-purple-100/80 text-purple-600 group-hover:bg-purple-600 group-hover:text-white',
      borderHover: 'hover:border-purple-400 hover:bg-purple-50/40',
      textHover: 'group-hover:text-purple-600',
      arrowHover: 'group-hover:text-purple-600',
    },
    canEditChamber && {
      href: '/dashboard/chambers',
      titleBn: 'চেম্বার ও শিডিউল',
      titleEn: 'Chambers & Schedules',
      descBn: 'সময়সূচি ও চেম্বার তথ্য',
      descEn: 'Manage chamber schedule',
      icon: Building2,
      bgIcon: 'bg-cyan-100/80 text-cyan-700 group-hover:bg-cyan-600 group-hover:text-white',
      borderHover: 'hover:border-cyan-400 hover:bg-cyan-50/40',
      textHover: 'group-hover:text-cyan-700',
      arrowHover: 'group-hover:text-cyan-700',
    },
    canManageSupport && {
      href: '/dashboard/support',
      titleBn: 'সহায়তা ডেস্ক',
      titleEn: 'Support Desk',
      descBn: 'রোগীর সমস্যা ও সাপোর্ট টিকেট',
      descEn: 'Patient inquiries & support tickets',
      icon: Headphones,
      bgIcon: 'bg-rose-100/80 text-rose-600 group-hover:bg-rose-600 group-hover:text-white',
      borderHover: 'hover:border-rose-400 hover:bg-rose-50/40',
      textHover: 'group-hover:text-rose-600',
      arrowHover: 'group-hover:text-rose-600',
    },
  ].filter(Boolean) as Array<{
    href: string;
    titleBn: string;
    titleEn: string;
    descBn: string;
    descEn: string;
    icon: any;
    bgIcon: string;
    borderHover: string;
    textHover: string;
    arrowHover: string;
  }>;

  return (
    <div className="space-y-6 sm:space-y-8 font-sans">
      {/* Toast Notification for Manual Refresh */}
      {showToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-2xl flex items-center space-x-2 animate-bounce">
          <Check className="h-4 w-4 text-emerald-400" />
          <span>{lang === 'bn' ? 'তথ্য রিয়েল-টাইমে আপডেট করা হয়েছে' : 'Real-time data updated'}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 mb-1">
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
              isAssistant 
                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                : 'bg-blue-50 text-blue-600 border-blue-200'
            }`}>
              {isAssistant ? (
                <>
                  <Users className="h-3 w-3 mr-1 text-indigo-500" />
                  {lang === 'bn' ? 'সহকারী কন্ট্রোল ডেস্ক' : 'Assistant Desk'}
                </>
              ) : (
                <>
                  <Sparkles className="h-3 w-3 mr-1 text-blue-500" />
                  {lang === 'bn' ? 'লাইভ চেম্বার কন্ট্রোল' : 'Live Chamber Control'}
                </>
              )}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
            {welcomeText}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {isAssistant ? (
              lang === 'bn' ? (
                <>
                  সহযোগী ডাক্তার: <strong className="text-slate-900 font-bold">{cleanDoctorName ? `ডা. ${cleanDoctorName}` : 'ডাক্তার'}</strong> • চেম্বার ও লাইভ সিরিয়াল পরিচালনা
                </>
              ) : (
                <>
                  Assisting: <strong className="text-slate-900 font-bold">{cleanDoctorName ? `Dr. ${cleanDoctorName}` : 'Doctor'}</strong> • Live queue and chamber management
                </>
              )
            ) : (
              lang === 'bn'
                ? 'আপনার চেম্বারের রিয়েল-টাইম সামারি ও লাইভ পারফরম্যান্স ওভারভিউ'
                : 'Real-time summary and live performance overview of your practice'
            )}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-white border border-slate-200 rounded-xl p-2 h-[42px] flex items-center justify-center hover:bg-slate-50 transition-colors shadow-sm">
            <NotificationBell endpoint="/api/dashboard/notifications" align="right" placement="bottom" />
          </div>
          <button
            onClick={() => fetchStats(true)}
            disabled={loading}
            className="w-fit flex items-center space-x-2 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 hover:text-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 shadow-sm transition-all text-xs font-semibold h-[42px] active:scale-95"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-blue-600 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('dashboard.refreshBtn')}</span>
          </button>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs sm:text-sm text-red-600 flex items-start space-x-2.5">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !data && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-28 rounded-2xl bg-slate-100 border border-slate-200 animate-pulse" />
            ))}
          </div>
          <div className="h-64 rounded-2xl bg-slate-100 border border-slate-200 animate-pulse" />
        </div>
      )}

      {data && (
        <>
          {/* 1. Daily Real-Time Stats Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* Appointments today */}
            <div className="bg-white/90 backdrop-blur-sm border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {t('dashboard.todayApps')}
                </span>
                <div className="p-2 bg-blue-50 rounded-xl">
                  <Calendar className="h-4 w-4 text-blue-600" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {formatDigitsByLanguage(data.today.total, lang)}
              </div>
              <p className="text-[10px] text-slate-600 mt-1 font-medium">
                {lang === 'bn' ? 'আজকের মোট সিরিয়াল সংখ্যা' : 'Total serials booked today'}
              </p>
            </div>

            {/* Completed today */}
            <div className="bg-white/90 backdrop-blur-sm border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {t('dashboard.completedApps')}
                </span>
                <div className="p-2 bg-emerald-50 rounded-xl">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {formatDigitsByLanguage(data.today.completed, lang)}
              </div>
              <p className="text-[10px] text-emerald-600 mt-1 font-medium">
                {lang === 'bn' ? 'দেখা সম্পন্ন হয়েছে' : 'Consultations completed'}
              </p>
            </div>

            {/* Pending Queue */}
            <div className="bg-white/90 backdrop-blur-sm border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {t('dashboard.pendingQueue')}
                </span>
                <div className="p-2 bg-amber-50 rounded-xl">
                  <Users className="h-4 w-4 text-amber-600" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {formatDigitsByLanguage(data.today.pending, lang)}
              </div>
              <p className="text-[10px] text-amber-600 mt-1 font-medium">
                {lang === 'bn' ? 'লাইভে অপেক্ষমাণ রোগী' : 'Patients waiting in queue'}
              </p>
            </div>

            {/* Card 4: Role-aware Stat Card */}
            {isAssistant && !canCollectBilling ? (
              <div className="bg-white/90 backdrop-blur-sm border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md transition-all col-span-2 lg:col-span-1">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
                    {lang === 'bn' ? 'সক্রিয় চেম্বার' : 'Active Chambers'}
                  </span>
                  <div className="p-2 bg-indigo-50 rounded-xl">
                    <Building2 className="h-4 w-4 text-indigo-600" />
                  </div>
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {formatDigitsByLanguage(data.chambersSummary?.filter((c) => c.isScheduledToday).length || 0, lang)}
                </div>
                <p className="text-[10px] text-indigo-600 mt-1 font-medium">
                  {lang === 'bn' ? 'আজকের নির্ধারিত চেম্বার ডিউটি' : 'Scheduled duty chambers today'}
                </p>
              </div>
            ) : isAssistant ? (
              <div className="bg-white/90 backdrop-blur-sm border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md transition-all col-span-2 lg:col-span-1">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
                    {lang === 'bn' ? 'আজকের ফি আদায়' : "Today's Collection"}
                  </span>
                  <div className="w-8 h-8 flex items-center justify-center bg-purple-50 rounded-xl">
                    <CreditCard className="h-4 w-4 text-purple-600" />
                  </div>
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  ৳{formatDigitsByLanguage(data.today.revenue, lang)}
                </div>
                <p className="text-[10px] text-purple-600 mt-1 font-medium">
                  {lang === 'bn' ? 'সংগৃহীত কনসালটেশন ফি' : 'Collected consultation fees'}
                </p>
              </div>
            ) : (
              <div className="bg-white/90 backdrop-blur-sm border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md transition-all col-span-2 lg:col-span-1">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
                    {t('dashboard.todayRevenue')}
                  </span>
                  <div className="w-8 h-8 flex items-center justify-center bg-purple-50 rounded-xl">
                    <span className="font-extrabold text-purple-600 text-sm">৳</span>
                  </div>
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  ৳{formatDigitsByLanguage(data.today.revenue, lang)}
                </div>
                <p className="text-[10px] text-purple-600 mt-1 font-medium">
                  {lang === 'bn'
                    ? `চলতি মাস: ৳${formatDigitsByLanguage(data.month.revenue, lang)}`
                    : `This month: ৳${formatDigitsByLanguage(data.month.revenue, lang)}`}
                </p>
              </div>
            )}
          </div>

          {/* 2. Today's Active Chambers Schedule Section */}
          <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-blue-50 rounded-xl">
                  <Building2 className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    {lang === 'bn' ? 'আজকের চেম্বার শিডিউল ও স্ট্যাটাস' : "Today's Active Chambers & Schedule"}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {isAssistant
                      ? (lang === 'bn'
                        ? 'আপনার নির্ধারিত চেম্বার ও রিয়েল-টাইম রোগী সংখ্যা'
                        : 'Your assigned chamber schedule and live patient counts')
                      : (lang === 'bn'
                        ? 'আজকের সকল অ্যাক্টিভ চেম্বার ও রিয়েল-টাইম রোগী সংখ্যা'
                        : 'All chambers scheduled for today and live patient counts')}
                  </p>
                </div>
              </div>
              {canManageQueue && (
                <Link
                  href="/dashboard/queue"
                  className="hidden sm:flex items-center space-x-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl transition-colors"
                >
                  <span>{lang === 'bn' ? 'লাইভ কিউ ম্যানেজমেন্ট' : 'Open Live Queue'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>

            {(!data.chambersSummary || data.chambersSummary.length === 0) ? (
              <div className="py-10 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                <Building2 className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                <p className="text-xs sm:text-sm text-slate-600 font-medium">
                  {isAssistant
                    ? (lang === 'bn' ? 'আপনার জন্য কোনো চেম্বার বরাদ্দ করা হয়নি।' : 'No chamber assigned to your account.')
                    : (lang === 'bn' ? 'কোনো চেম্বার কনফিগার করা হয়নি।' : 'No chambers configured.')}
                </p>
                {(!isAssistant || canEditChamber) && (
                  <Link
                    href="/dashboard/chambers"
                    className="inline-flex items-center text-xs font-bold text-blue-600 hover:underline mt-2"
                  >
                    {lang === 'bn' ? 'চেম্বার যোগ করুন ➔' : 'Add Chamber ➔'}
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.chambersSummary.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-bold text-slate-900 text-sm truncate">{c.name}</h3>
                        <span
                          className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border ${
                            c.isScheduledToday
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {c.isScheduledToday
                            ? lang === 'bn'
                              ? 'আজকে সক্রিয়'
                              : 'Active Today'
                            : lang === 'bn'
                            ? 'আজকে বন্ধ'
                            : 'Off Today'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 flex items-center mb-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400 mr-1 shrink-0" />
                        <span className="truncate">{c.address}, {c.city}</span>
                      </p>

                      <p className="text-xs text-slate-500 flex items-center mb-3">
                        <Clock className="h-3.5 w-3.5 text-slate-400 mr-1 shrink-0" />
                        <span>{c.scheduleTime}</span>
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                      <div className="flex items-center space-x-3 text-xs">
                        <div>
                          <span className="text-slate-400 text-[10px] block font-medium">
                            {lang === 'bn' ? 'মোট সিরিয়াল' : 'Total'}
                          </span>
                          <span className="font-extrabold text-slate-900">
                            {formatDigitsByLanguage(c.totalToday, lang)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 text-[10px] block font-medium">
                            {lang === 'bn' ? 'সম্পন্ন' : 'Done'}
                          </span>
                          <span className="font-extrabold text-emerald-600">
                            {formatDigitsByLanguage(c.completedToday, lang)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 text-[10px] block font-medium">
                            {lang === 'bn' ? 'অপেক্ষমাণ' : 'Pending'}
                          </span>
                          <span className="font-extrabold text-amber-600">
                            {formatDigitsByLanguage(c.pendingToday, lang)}
                          </span>
                        </div>
                      </div>

                      {canManageQueue ? (
                        <Link
                          href="/dashboard/queue"
                          className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition-colors shrink-0"
                          title={lang === 'bn' ? 'লাইভ কিউ খুলুন' : 'Open Live Queue'}
                        >
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      ) : canManageAppointments ? (
                        <Link
                          href="/dashboard/appointments"
                          className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition-colors shrink-0"
                          title={lang === 'bn' ? 'সিরিয়াল দেখুন' : 'View Serials'}
                        >
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Performance Analytics & Patient Ratios Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Visit Type Breakdown Card */}
            <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="p-2 bg-indigo-50 rounded-xl">
                    <TrendingUp className="h-4 w-4 text-indigo-600" />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    {lang === 'bn' ? 'রোগী দেখার অনুপাত (Visit Breakdown)' : 'Patient Visit Breakdown'}
                  </h3>
                </div>
                <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                  {lang === 'bn' ? 'আজকের অনুপাত' : 'Today'}
                </span>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>
                    {lang === 'bn' ? 'নতুন রোগী (First Visit): ' : 'First Visit: '}
                    <strong className="text-blue-600">{formatDigitsByLanguage(firstVisitCount, lang)}</strong>
                  </span>
                  <span>
                    {lang === 'bn' ? 'ফলো-আপ (Follow Up): ' : 'Follow Up: '}
                    <strong className="text-indigo-600">{formatDigitsByLanguage(followUpCount, lang)}</strong>
                  </span>
                </div>
                <div className="h-3 w-full bg-indigo-100 rounded-full overflow-hidden flex">
                  <div
                    className="h-full bg-blue-600 transition-all duration-500"
                    style={{ width: `${firstVisitPct}%` }}
                    title={`First Visit: ${firstVisitPct}%`}
                  />
                  <div
                    className="h-full bg-indigo-500 transition-all duration-500"
                    style={{ width: `${100 - firstVisitPct}%` }}
                    title={`Follow Up: ${100 - firstVisitPct}%`}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
                  <span className="flex items-center">
                    <span className="w-2 h-2 rounded-full bg-blue-600 mr-1" /> First Visit ({firstVisitPct}%)
                  </span>
                  <span className="flex items-center">
                    <span className="w-2 h-2 rounded-full bg-indigo-500 mr-1" /> Follow Up ({100 - firstVisitPct}%)
                  </span>
                </div>
              </div>
            </div>

            {/* Role-tailored Right Card: Assistant Queue Progress vs Doctor Monthly Performance */}
            {isAssistant ? (
              <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="p-2 bg-emerald-50 rounded-xl">
                      <Activity className="h-4 w-4 text-emerald-600" />
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900">
                      {lang === 'bn' ? 'আজকের সিরিয়াল অগ্রগতি' : "Today's Queue Progress"}
                    </h3>
                  </div>
                  <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">
                    {data.today.total > 0
                      ? `${Math.round((data.today.completed / data.today.total) * 100)}% ${lang === 'bn' ? 'সম্পন্ন' : 'Done'}`
                      : lang === 'bn' ? 'কোনো সিরিয়াল নেই' : 'No Serials'}
                  </span>
                </div>

                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-[10px] text-slate-500 font-semibold block">
                        {lang === 'bn' ? 'দেখা সম্পন্ন' : 'Completed'}
                      </span>
                      <span className="text-lg font-extrabold text-emerald-600">
                        {formatDigitsByLanguage(data.today.completed, lang)} / {formatDigitsByLanguage(data.today.total, lang)}
                      </span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-[10px] text-slate-500 font-semibold block">
                        {lang === 'bn' ? 'লাইনে অপেক্ষমাণ' : 'In Waiting Queue'}
                      </span>
                      <span className="text-lg font-extrabold text-amber-600">
                        {formatDigitsByLanguage(data.today.pending, lang)}
                      </span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-500 rounded-full"
                      style={{
                        width: `${data.today.total > 0 ? Math.min(100, Math.round((data.today.completed / data.today.total) * 100)) : 0}%`,
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                    <span className="flex items-center text-slate-600 font-medium">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 mr-1.5" />
                      {lang === 'bn' ? 'সহকারী ডেস্ক লাইভ সিঙ্ক' : 'Assistant Desk Live Sync'}
                    </span>
                    <span className="font-semibold text-slate-700 truncate max-w-[180px]">
                      {cleanDoctorName ? (lang === 'bn' ? `সহযোগী: ডা. ${cleanDoctorName}` : `Assisting: Dr. ${cleanDoctorName}`) : ''}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="p-2 bg-emerald-50 rounded-xl">
                      <Calendar className="h-4 w-4 text-emerald-600" />
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900">
                      {lang === 'bn' ? 'চলতি মাসের অগ্রগতি' : 'Monthly Performance'}
                    </h3>
                  </div>
                  <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">
                    {lang === 'bn' ? 'চলতি মাস' : 'This Month'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-500 font-semibold block">
                      {lang === 'bn' ? 'মাসের মোট রোগী' : 'Monthly Patients'}
                    </span>
                    <span className="text-lg font-extrabold text-slate-900">
                      {formatDigitsByLanguage(data.month.appointments, lang)}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-500 font-semibold block">
                      {lang === 'bn' ? 'মাসের মোট আয়' : 'Monthly Earnings'}
                    </span>
                    <span className="text-lg font-extrabold text-emerald-600">
                      ৳{formatDigitsByLanguage(data.month.revenue, lang)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 4. Quick Operational Navigation Shortcuts Grid */}
          <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  {lang === 'bn' ? 'কুইক একশন শর্টকাট' : 'Quick Actions Hub'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isAssistant
                    ? (lang === 'bn' ? 'আপনার নির্ধারিত অনুমোদিত কার্যক্রমের শর্টকাট' : 'Permitted operational actions for your role')
                    : (lang === 'bn' ? 'চেম্বার ও ক্লিনিকাল কার্যক্রমের প্রধান শর্টকাট' : 'Primary shortcuts for practice & clinical operations')}
                </p>
              </div>
            </div>

            {isAssistant ? (
              assistantShortcuts.length === 0 ? (
                <div className="py-8 text-center text-slate-500 text-xs">
                  {lang === 'bn' ? 'আপনার অ্যাকাউন্টের জন্য কোনো কুইক একশন উপলব্ধ নেই।' : 'No quick actions available for your account.'}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                  {assistantShortcuts.map((s, idx) => (
                    <Link
                      key={s.href + idx}
                      href={s.href}
                      className={`group p-4 rounded-xl border border-slate-200 ${s.borderHover} bg-slate-50/50 transition-all flex flex-col justify-between`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className={`p-2.5 rounded-xl transition-all ${s.bgIcon}`}>
                          <s.icon className="h-5 w-5" />
                        </div>
                        <ArrowRight className={`h-4 w-4 text-slate-400 ${s.arrowHover} group-hover:translate-x-1 transition-all`} />
                      </div>
                      <div>
                        <h3 className={`font-bold text-slate-900 text-xs sm:text-sm ${s.textHover} transition-colors`}>
                          {lang === 'bn' ? s.titleBn : s.titleEn}
                        </h3>
                        <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">
                          {lang === 'bn' ? s.descBn : s.descEn}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                {/* Doctor Shortcut 1: Write Prescription */}
                <Link
                  href="/dashboard/prescriptions"
                  className="group p-4 rounded-xl border border-slate-200 hover:border-blue-400 bg-slate-50/50 hover:bg-blue-50/40 transition-all flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="p-2.5 bg-blue-100/80 group-hover:bg-blue-600 group-hover:text-white text-blue-600 rounded-xl transition-all">
                      <FileText className="h-5 w-5" />
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-xs sm:text-sm group-hover:text-blue-600 transition-colors">
                      {lang === 'bn' ? 'প্রেসক্রিপশন সমূহ' : 'Prescriptions List'}
                    </h3>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {lang === 'bn' ? 'ডিজিটাল প্রেসক্রিপশন ও প্রিন্ট' : 'Create digital prescription'}
                    </p>
                  </div>
                </Link>

                {/* Doctor Shortcut 2: Live Queue Board */}
                <Link
                  href="/dashboard/queue"
                  className="group p-4 rounded-xl border border-slate-200 hover:border-amber-400 bg-slate-50/50 hover:bg-amber-50/40 transition-all flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="p-2.5 bg-amber-100/80 group-hover:bg-amber-600 group-hover:text-white text-amber-600 rounded-xl transition-all">
                      <Users className="h-5 w-5" />
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-amber-600 group-hover:translate-x-1 transition-all" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-xs sm:text-sm group-hover:text-amber-600 transition-colors">
                      {lang === 'bn' ? 'লাইভ কিউ বোর্ড' : 'Live Queue Board'}
                    </h3>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {lang === 'bn' ? 'সিরিয়াল কল ও রিয়েল-টাইম ট্র্যাকিং' : 'Call next patient in queue'}
                    </p>
                  </div>
                </Link>

                {/* Doctor Shortcut 3: Consultation Billing */}
                <Link
                  href="/dashboard/billing"
                  className="group p-4 rounded-xl border border-slate-200 hover:border-purple-400 bg-slate-50/50 hover:bg-purple-50/40 transition-all flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="p-2.5 bg-purple-100/80 group-hover:bg-purple-600 group-hover:text-white text-purple-600 rounded-xl transition-all">
                      <CreditCard className="h-5 w-5" />
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-purple-600 group-hover:translate-x-1 transition-all" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-xs sm:text-sm group-hover:text-purple-600 transition-colors">
                      {lang === 'bn' ? 'ফি ও বিল কালেকশন' : 'Fee Billing & Receipts'}
                    </h3>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {lang === 'bn' ? 'কনসালটেশন ফি ও ইনভয়েস' : 'Collect fees and print receipt'}
                    </p>
                  </div>
                </Link>

                {/* Doctor Shortcut 4: Chamber Setup */}
                <Link
                  href="/dashboard/chambers"
                  className="group p-4 rounded-xl border border-slate-200 hover:border-emerald-400 bg-slate-50/50 hover:bg-emerald-50/40 transition-all flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="p-2.5 bg-emerald-100/80 group-hover:bg-emerald-600 group-hover:text-white text-emerald-600 rounded-xl transition-all">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-1 transition-all" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-xs sm:text-sm group-hover:text-emerald-600 transition-colors">
                      {lang === 'bn' ? 'চেম্বার ও শিডিউল' : 'Chambers & Leaves'}
                    </h3>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {lang === 'bn' ? 'সময়সূচি ও ছুটি পরিবর্তন' : 'Manage schedules and leave'}
                    </p>
                  </div>
                </Link>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
