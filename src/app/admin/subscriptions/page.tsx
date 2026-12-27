'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  CreditCard,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Coins,
  Loader2,
  Search,
} from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';

const translations = {
  en: {
    title: 'Platform Subscription Payments',
    subtitle: 'Verify and approve subscription payment submissions from doctor workspaces.',
    refresh: 'Refresh',
    noPayments: 'No pending subscription payments found.',
    doctor: 'Doctor Profile / Tenant',
    paymentDate: 'Submitted Date',
    method: 'Method',
    trxId: 'Transaction ID (TrxID)',
    amount: 'Amount Paid',
    planType: 'Plan Duration',
    actions: 'Actions',
    approve: 'Approve & Activate',
    reject: 'Reject',
    status: 'Status',
    pending: 'Awaiting Verification',
    approved: 'Verified & Approved',
    planMonthly: 'Monthly (30 Days Extension)',
    planYearly: 'Yearly (365 Days Extension)',
    successApprove: 'Subscription payment approved successfully.',
    successReject: 'Payment proof rejected.',
    tenantLabel: 'Tenant',
    codeLabel: 'Code',
    detectedPlan: 'Detected Plan',
    soloBasic: 'Basic',
    soloPro: 'Pro',
    soloPremium: 'Premium',
    customPlan: 'Custom / Legacy',
    verified: 'Verified',
    allPayments: 'All Payments',
    allPlansInclude: 'All Plans Include',
    commonFeatures: 'Online Booking · Live Queue · Billing · Digital Prescription · Reports · Reviews · Notifications · Bangla & English',
    planLimits: 'Plan Limits',
    // Plans inner text
    basicSubtitle: 'For Doctors',
    proSubtitle: 'For Growing Practices',
    premiumSubtitle: 'For Advanced Practices',
    badgeMostPopular: 'Most Popular',
    badgePremium: 'Premium',
    limit1Doctor: '1 Doctor',
    limit1Chamber: '1 Chamber',
    limit3Chambers: 'Up to 3 Chambers',
    limit1Assistant: '1 Assistant',
    limit3Assistants: 'Up to 3 Assistants',
    limitUnlimitedChambers: 'Unlimited Chambers',
    limitUnlimitedAssistants: 'Unlimited Assistants',
    limitUnlimitedPatients: 'Unlimited Patients',
    limit500Sms: '500 SMS/month',
    limit1500Sms: '1,500 SMS/month',
    limit3000Sms: '3,000 SMS/month',
    limit10Chambers: 'Up to 10 Chambers',
    limit10Assistants: 'Up to 10 Assistants',
    previous: 'Previous',
    next: 'Next',
    searchPlaceholder: 'Search by TrxID or Doctor...',
  },
  bn: {
    title: 'প্লাটফর্ম সাবস্ক্রিপশন পেমেন্ট',
    subtitle: 'ডক্টরদের সাবমিট করা পেমেন্ট ভেরিফাই এবং সাবস্ক্রিপশন মেয়াদ বৃদ্ধি করুন।',
    refresh: 'রিফ্রেশ',
    noPayments: 'কোনো মুলতুবি সাবস্ক্রিপশন পেমেন্ট পাওয়া যায়নি।',
    doctor: 'ডক্টর প্রোফাইল / টেন্যান্ট',
    paymentDate: 'সাবমিট করার তারিখ',
    method: 'পেমেন্ট মাধ্যম',
    trxId: 'ট্রানজেকশন আইডি',
    amount: 'পরিশোধিত টাকা',
    planType: 'প্ল্যানের মেয়াদ',
    actions: 'অ্যাকশন',
    approve: 'অনুমোদন করুন',
    reject: 'প্রত্যাখ্যান',
    status: 'স্ট্যাটাস',
    pending: 'যাচাইয়ের অপেক্ষায়',
    approved: 'অনুমোদিত',
    planMonthly: 'মাসিক (৩০ দিন মেয়াদ বৃদ্ধি)',
    planYearly: 'বাৎসরিক (৩৬৫ দিন মেয়াদ বৃদ্ধি)',
    successApprove: 'সাবস্ক্রিপশন পেমেন্ট সফলভাবে অনুমোদিত হয়েছে।',
    successReject: 'পেমেন্ট প্রমাণ প্রত্যাখ্যাত হয়েছে।',
    tenantLabel: 'টেন্যান্ট',
    codeLabel: 'কোড',
    detectedPlan: 'সনাক্তকৃত প্ল্যান',
    soloBasic: 'বেসিক',
    soloPro: 'প্রো',
    soloPremium: 'প্রিমিয়াম',
    customPlan: 'কাস্টম / লেগাসি',
    verified: 'যাচাইকৃত',
    allPayments: 'সব পেমেন্ট',
    allPlansInclude: 'সব প্ল্যানে অন্তর্ভুক্ত',
    commonFeatures: 'অনলাইন বুকিং · লাইভ কিউ · বিলিং · ডিজিটাল প্রেসক্রিপশন · রিপোর্ট · রিভিউ · নোটিফিকেশন · বাংলা ও ইংরেজি',
    planLimits: 'প্ল্যান লিমিট',
    // Plans inner text
    basicSubtitle: 'ডাক্তারদের জন্য',
    proSubtitle: 'বিকাশমান চেম্বারের জন্য',
    premiumSubtitle: 'অ্যাডভান্সড চেম্বারের জন্য',
    badgeMostPopular: 'সবচেয়ে জনপ্রিয়',
    badgePremium: 'প্রিমিয়াম',
    limit1Doctor: '১ জন ডাক্তার',
    limit1Chamber: '১টি চেম্বার',
    limit3Chambers: 'সর্বোচ্চ ৩টি চেম্বার',
    limit1Assistant: '১ জন অ্যাসিস্ট্যান্ট',
    limit3Assistants: 'সর্বোচ্চ ৩ জন অ্যাসিস্ট্যান্ট',
    limitUnlimitedChambers: 'আনলিমিটেড চেম্বার',
    limitUnlimitedAssistants: 'আনলিমিটেড অ্যাসিস্ট্যান্ট',
    limitUnlimitedPatients: 'আনলিমিটেড রোগী',
    limit500Sms: '৫০০ এসএমএস/মাস',
    limit1500Sms: '১,৫০০ এসএমএস/মাস',
    limit3000Sms: '৩,০০০ এসএমএস/মাস',
    limit10Chambers: 'সর্বোচ্চ ১০টি চেম্বার',
    limit10Assistants: 'সর্বোচ্চ ১০ জন অ্যাসিস্ট্যান্ট',
    previous: 'পূর্ববর্তী',
    next: 'পরবর্তী',
    searchPlaceholder: 'TrxID বা ডাক্তার দিয়ে খুঁজুন...',
  },
};

interface PaymentRecord {
  id: string;
  tenantId: string;
  tenantNameEn: string;
  tenantNameBn: string;
  doctorDisplayEn: string;
  doctorDisplayBn: string;
  doctorCode: string | null;
  transactionId: string;
  paymentDate: string;
  paymentMethod: string;
  amount: number;
  verifiedAt: string | null;
  createdAt: string;
}

export default function AdminSubscriptionsPage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [filterStatus, setFilterStatus] = useState<'pending' | 'all'>('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [durations, setDurations] = useState<Record<string, 'monthly' | 'yearly'>>({});
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fetchPayments = useCallback(async (p = 1, showLoader = false, s = search) => {
    if (showLoader) setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/subscriptions?status=${filterStatus}&page=${p}&search=${encodeURIComponent(s)}`);
      if (!res.ok) throw new Error('Failed to load subscription payments.');
      const data = await res.json();
      setPayments(data.payments);
      if (data.pagination) {
        setPage(data.pagination.page);
        setTotalPages(data.pagination.totalPages);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      if (showLoader) setLoading(false);
    }
  }, [filterStatus, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPayments(1, true, search);
    }, 500);
    return () => clearTimeout(timer);
  }, [search, filterStatus, fetchPayments]);

  function triggerToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function handleVerify(paymentId: string, action: 'approve' | 'reject') {
    const confirmMsg = action === 'approve'
      ? 'Approve this payment and extend subscription?'
      : 'Reject this payment proof?';
    if (!confirm(confirmMsg)) return;

    setActionLoading(paymentId + action);
    const planDuration = durations[paymentId] || 'monthly';

    try {
      const res = await fetch('/api/admin/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId, action, planDuration }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to process payment');
      }
      triggerToast(action === 'approve' ? t.successApprove : t.successReject);
      fetchPayments(page, false);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error');
    } finally {
      setActionLoading(null);
    }
  }

  function handleDurationChange(paymentId: string, val: 'monthly' | 'yearly') {
    setDurations((prev) => ({ ...prev, [paymentId]: val }));
  }

  const plans = [
    {
      name: t.soloBasic,
      subtitle: t.basicSubtitle,
      amount: 2999 as number | null,
      badge: undefined as string | undefined,
      badgeColor: undefined as string | undefined,
      limits: [t.limit1Doctor, t.limit1Chamber, t.limit1Assistant, t.limitUnlimitedPatients, t.limit500Sms],
    },
    {
      name: t.soloPro,
      subtitle: t.proSubtitle,
      amount: 4499 as number | null,
      badge: t.badgeMostPopular,
      badgeColor: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
      limits: [t.limit1Doctor, t.limit3Chambers, t.limit3Assistants, t.limitUnlimitedPatients, t.limit1500Sms],
    },
    {
      name: t.soloPremium,
      subtitle: t.premiumSubtitle,
      amount: 6999 as number | null,
      badge: t.badgePremium,
      badgeColor: 'text-purple-400 bg-purple-500/10 border-purple-500/25',
      limits: [t.limit1Doctor, t.limit10Chambers, t.limit10Assistants, t.limitUnlimitedPatients, t.limit3000Sms],
    },
  ];

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-[100] flex items-center gap-2 bg-purple-900/90 border border-purple-700 text-purple-200 text-xs font-semibold px-4 py-3 rounded-xl shadow-xl animate-in slide-in-from-top-2">
          <CheckCircle className="h-4 w-4 text-purple-400" />
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-purple-500" />
            {t.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-1">{t.subtitle}</p>
        </div>
        <button
          onClick={() => fetchPayments(1, true)}
          disabled={loading}
          className="flex items-center gap-2 bg-white/80 hover:bg-slate-100 disabled:opacity-50 text-slate-700 hover:text-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 transition-colors text-xs font-semibold"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{t.refresh}</span>
        </button>
      </div>

      {/* Subscription Pricing Models Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {plans.map((pkg) => (
          <div
            key={pkg.name}
            className={`glass-card rounded-2xl border p-5 bg-gradient-to-br from-slate-900/40 to-slate-950/60 flex flex-col gap-3 relative overflow-hidden ${
              pkg.badge === t.badgeMostPopular
                ? 'border-amber-500/30'
                : 'border-slate-200'
            }`}
          >
            {pkg.badge && (
              <span className={`absolute top-3 right-3 ${pkg.badgeColor ?? 'text-purple-400 bg-purple-500/10 border-purple-500/25'} border text-[8px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full`}>
                {pkg.badge}
              </span>
            )}

            {/* Name + subtitle */}
            <div>
              <h3 className="text-xs font-extrabold text-slate-900">{pkg.name}</h3>
              <p className="text-[9px] text-slate-600 mt-0.5">{pkg.subtitle}</p>
            </div>

            {/* Price */}
            <div className="flex items-baseline gap-1 text-purple-400 font-extrabold">
              {pkg.amount === null ? (
                <span className="text-xl font-black tracking-tight">Custom Pricing</span>
              ) : (
                <>
                  <span className="text-base">&#2547;</span>
                  <span className="text-2xl font-black tracking-tight">{formatDigitsByLanguage(pkg.amount, lang)}</span>
                  <span className="text-[10px] text-slate-600 font-normal">/month</span>
                </>
              )}
            </div>

            {/* Plan Limits */}
            <div className="border-t border-slate-200 pt-2.5">
              <p className="text-[9px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                {t.planLimits}
              </p>
              <ul className="space-y-1">
                {pkg.limits.map((item) => (
                  <li key={item} className="flex items-start gap-1.5 text-[9px] text-slate-700">
                    <span className="text-purple-500 shrink-0 mt-px">&#9656;</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>

      {/* All Plans Include — common features banner */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5">
        <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider shrink-0">
          {t.allPlansInclude}:
        </span>
        <span className="text-[10px] text-slate-600">{t.commonFeatures}</span>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex gap-2">
          <button
            onClick={() => setFilterStatus('pending')}
            className={`px-4 py-2 text-xs font-bold rounded-xl border transition-all ${
              filterStatus === 'pending'
                ? 'bg-purple-600/10 border-purple-500/30 text-purple-400'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-700'
            }`}
          >
            {t.pending}
          </button>
          <button
            onClick={() => setFilterStatus('all')}
            className={`px-4 py-2 text-xs font-bold rounded-xl border transition-all ${
              filterStatus === 'all'
                ? 'bg-purple-600/10 border-purple-500/30 text-purple-400'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-700'
            }`}
          >
            {t.allPayments}
          </button>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder={t.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-purple-500 transition-colors"
          />
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {/* Payment List */}
      {loading && payments.length === 0 ? (
        <div className="space-y-4">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="h-32 bg-slate-50 border border-slate-200 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : payments.length === 0 ? (
        <div className="py-20 text-center bg-white/10 border border-slate-200 rounded-2xl">
          <Coins className="h-10 w-10 text-slate-700 mx-auto mb-2" />
          <p className="text-xs text-slate-700">{t.noPayments}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {payments.map((p) => {
            const duration = durations[p.id] || 'monthly';
            return (
              <div key={p.id} className="glass-card rounded-2xl border border-slate-200 p-5 flex flex-col md:flex-row justify-between gap-6">
                {/* Details */}
                <div className="flex-1 space-y-3.5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-slate-900 text-sm font-extrabold shrink-0">
                      {(lang === 'bn' ? p.tenantNameBn : p.tenantNameEn).charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {lang === 'bn' ? p.doctorDisplayBn : p.doctorDisplayEn}
                      </h3>
                      <p className="text-[10px] text-slate-600 mt-0.5">
                        {t.tenantLabel}: <span className="text-slate-700">{lang === 'bn' ? p.tenantNameBn : p.tenantNameEn}</span>
                        {p.doctorCode && ` · ${t.codeLabel}: ${p.doctorCode}`}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-slate-200 pt-3.5 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-600 font-bold block uppercase tracking-wider">{t.method}</span>
                      <span className="text-slate-900 font-semibold mt-0.5 block capitalize">{p.paymentMethod}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-600 font-bold block uppercase tracking-wider">{t.trxId}</span>
                      <span className="text-slate-900 font-mono font-semibold mt-0.5 block">{p.transactionId}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-600 font-bold block uppercase tracking-wider">{t.amount}</span>
                      <span className="text-purple-400 font-extrabold mt-0.5 block">&#2547;{formatDigitsByLanguage(p.amount, lang)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-600 font-bold block uppercase tracking-wider">{t.detectedPlan}</span>
                      <span className="text-blue-400 font-bold mt-0.5 block">
                        {p.amount === 2999
                          ? t.soloBasic
                          : p.amount === 4499
                          ? t.soloPro
                          : p.amount === 6999
                          ? t.soloPremium
                          : t.customPlan}
                      </span>
                    </div>
                    <div className="col-span-2 sm:col-span-4">
                      <span className="text-[10px] text-slate-600 font-bold block uppercase tracking-wider">{t.paymentDate}</span>
                      <span className="text-slate-700 mt-0.5 block">
                        {formatDigitsByLanguage(new Date(p.paymentDate).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB'), lang)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Verification Action Panel */}
                <div className="w-full md:w-64 bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-4">
                  {p.verifiedAt ? (
                    <div className="h-full flex flex-col items-center justify-center gap-1.5 py-4 text-center">
                      <CheckCircle className="h-7 w-7 text-emerald-400" />
                      <p className="text-xs font-bold text-slate-900">{t.verified}</p>
                      <p className="text-[10px] text-slate-600">
                        {formatDigitsByLanguage(new Date(p.verifiedAt).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB'), lang)}
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                          {t.planType}
                        </label>
                        <select
                          value={duration}
                          onChange={(e) => handleDurationChange(p.id, e.target.value as 'monthly' | 'yearly')}
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-purple-500"
                        >
                          <option value="monthly">{t.planMonthly}</option>
                          <option value="yearly">{t.planYearly}</option>
                        </select>
                      </div>

                      <div className="flex gap-2 pt-2 border-t border-slate-200">
                        <button
                          onClick={() => handleVerify(p.id, 'approve')}
                          disabled={actionLoading != null}
                          className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1"
                        >
                          {actionLoading === p.id + 'approve' ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : null}
                          {t.approve}
                        </button>
                        <button
                          onClick={() => handleVerify(p.id, 'reject')}
                          disabled={actionLoading != null}
                          className="px-3 py-2 bg-red-950/40 hover:bg-red-900/20 border border-red-900/30 text-red-400 hover:text-red-300 rounded-xl transition-all"
                        >
                          {t.reject}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 bg-white border border-slate-200 rounded-2xl">
          <div className="text-sm text-slate-700">
            Page <span className="font-medium">{page}</span> of <span className="font-medium">{totalPages}</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => fetchPayments(page - 1, true)}
              disabled={page === 1 || loading}
              className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {t.previous}
            </button>
            <button
              onClick={() => fetchPayments(page + 1, true)}
              disabled={page === totalPages || loading}
              className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {t.next}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}