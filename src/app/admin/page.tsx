'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  Search,
  CheckCircle,
  XCircle,
  PauseCircle,
  Users,
  Stethoscope,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Filter,
  CreditCard,
  AlertTriangle,
  Bell,
  X,
  Trash2,
} from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';
import Link from 'next/link';

const translations = {
  en: {
    title: 'Admin Panel',
    subtitle: 'Review and manage all registered doctor accounts and tenants.',
    addDoctor: 'Add Doctor',
    refresh: 'Refresh',
    filterStatus: 'Filter by Status',
    all: 'All Doctors',
    active: 'Active',
    pending: 'Pending Review',
    suspended: 'Suspended',
    deleted: 'Deleted',
    noDoctors: 'No doctors found.',
    doctor: 'Doctor / Profile',
    specialty: 'Specialty',
    bmdc: 'BMDC No.',
    experience: 'Experience',
    appointments: 'Appts',
    onboarded: 'Onboarded',
    status: 'Account Status',
    actions: 'Actions',
    approve: 'Approve',
    suspend: 'Suspend',
    delete: 'Delete',
    manageSub: 'Subscription',
    notOnboarded: 'Not Onboarded',
    years: 'yrs',
    prev: 'Prev',
    next: 'Next',
    page: 'Page',
    of: 'of',
    // Stats
    statsAll: 'Total Doctors',
    statsActive: 'Active',
    statsPending: 'Pending',
    statsSuspended: 'Suspended',
    subTrial: 'Trial',
    subActive: 'Active Plan',
    subExpired: 'Expired',
    subNone: 'No Subscription',
    // Confirm modal
    confirmTitle: 'Confirm Action',
    confirmCancel: 'Cancel',
    confirmProceed: 'Confirm',
    // Subscription modal
    subModalTitle: 'Manual Subscription Override',
    subPlanType: 'Plan Type',
    subPeriodEnd: 'Subscription End Date',
    subSmsQuota: 'Monthly SMS Quota',
    subSave: 'Save Changes',
    subSaving: 'Saving...',
    subSuccess: 'Subscription updated successfully.',
  },
  bn: {
    title: 'অ্যাডমিন প্যানেল',
    subtitle: 'নিবন্ধিত সকল ডাক্তার অ্যাকাউন্ট এবং টেন্যান্ট পর্যালোচনা ও পরিচালনা করুন।',
    addDoctor: 'ডাক্তার যোগ করুন',
    refresh: 'রিফ্রেশ',
    filterStatus: 'অবস্থা অনুযায়ী ফিল্টার',
    all: 'সব ডাক্তার',
    active: 'সক্রিয়',
    pending: 'পর্যালোচনাধীন',
    suspended: 'স্থগিত',
    deleted: 'মুছে ফেলা হয়েছে',
    noDoctors: 'কোনো ডাক্তার পাওয়া যায়নি।',
    doctor: 'ডাক্তার / প্রোফাইল',
    specialty: 'বিশেষজ্ঞ',
    bmdc: 'BMDC নং',
    experience: 'অভিজ্ঞতা',
    appointments: 'অ্যাপয়েন্টমেন্ট',
    onboarded: 'অনবোর্ডড',
    status: 'অ্যাকাউন্ট স্ট্যাটাস',
    actions: 'অ্যাকশন',
    approve: 'অনুমোদন',
    suspend: 'স্থগিত',
    delete: 'মুছে ফেলুন',
    manageSub: 'সাবস্ক্রিপশন',
    notOnboarded: 'অনবোর্ড হয়নি',
    years: 'বছর',
    prev: 'আগের',
    next: 'পরের',
    page: 'পৃষ্ঠা',
    of: '/',
    // Stats
    statsAll: 'মোট ডাক্তার',
    statsActive: 'সক্রিয়',
    statsPending: 'পর্যালোচনাধীন',
    statsSuspended: 'স্থগিত',
    subTrial: 'ট্রায়াল',
    subActive: 'সক্রিয় প্ল্যান',
    subExpired: 'মেয়াদোত্তীর্ণ',
    subNone: 'কোনো সাবস্ক্রিপশন নেই',
    // Confirm modal
    confirmTitle: 'নিশ্চিত করুন',
    confirmCancel: 'বাতিল',
    confirmProceed: 'নিশ্চিত',
    // Subscription modal
    subModalTitle: 'ম্যানুয়াল সাবস্ক্রিপশন আপডেট',
    subPlanType: 'প্ল্যানের ধরন',
    subPeriodEnd: 'সাবস্ক্রিপশন শেষের তারিখ',
    subSmsQuota: 'মাসিক SMS কোটা',
    subSave: 'পরিবর্তন সংরক্ষণ',
    subSaving: 'সংরক্ষণ হচ্ছে...',
    subSuccess: 'সাবস্ক্রিপশন সফলভাবে আপডেট হয়েছে।',
  },
};

interface SubscriptionInfo {
  status: string;
  planType: string;
  currentPeriodEnd: string;
}

interface DoctorInfo {
  userId: string;
  email: string | null;
  phone: string | null;
  slug: string | null;
  specialty: string | null;
  bmdcNumber: string | null;
  experience: number | null;
  education: string | null;
  isOnboarded: boolean;
  profilePictureUrl: string | null;
  fullName: string | null;
}

interface TenantRecord {
  tenantId: string;
  type: string;
  status: string;
  owner: {
    nameEn: string | null;
    nameBn: string | null;
    phone: string | null;
    email: string | null;
  };
  doctor: DoctorInfo | null;
  totalAppointments: number;
  subscription: SubscriptionInfo | null;
}

interface Stats {
  all: number;
  active?: number;
  pending?: number;
  suspended?: number;
  deleted?: number;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ── Reusable Confirmation Modal ────────────────────────────────────────────────
interface ConfirmModalProps {
  message: string;
  actionLabel: string;
  variant: 'danger' | 'warning';
  onConfirm: () => void;
  onCancel: () => void;
  t: typeof translations.en;
}

function ConfirmModal({ message, actionLabel, variant, onConfirm, onCancel, t }: ConfirmModalProps) {
  const dangerColors = variant === 'danger'
    ? 'bg-red-600 hover:bg-red-500 shadow-red-500/20'
    : 'bg-amber-600 hover:bg-amber-500 shadow-amber-500/20';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-50/80 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-3xl p-6 space-y-5 shadow-2xl animate-fade-in-up">
        <div className="flex items-start gap-3">
          <div className={`p-2 rounded-xl shrink-0 ${variant === 'danger' ? 'bg-red-500/15 text-red-400' : 'bg-amber-500/15 text-amber-400'}`}>
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">{t.confirmTitle}</h3>
            <p className="text-xs text-slate-700 mt-1 leading-relaxed">{message}</p>
          </div>
        </div>
        <div className="flex gap-3 pt-1">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
          >
            {t.confirmCancel}
          </button>
          <button
            onClick={onConfirm}
            className={`flex-1 py-2.5 text-slate-900 text-xs font-bold rounded-xl transition-all shadow-lg ${dangerColors}`}
          >
            {actionLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Manual Subscription Modal ─────────────────────────────────────────────────
interface SubModalProps {
  tenantId: string;
  doctorName: string;
  currentSub: SubscriptionInfo | null;
  onClose: () => void;
  onSuccess: () => void;
  t: typeof translations.en;
}

const PLAN_OPTIONS = ['trial', 'solo_basic', 'solo_pro', 'solo_premium'] as const;

function SubscriptionModal({ tenantId, doctorName, currentSub, onClose, onSuccess, t }: SubModalProps) {
  const [planType, setPlanType] = useState<string>(currentSub?.planType || 'solo_basic');

  function formatPlanName(plan: string) {
    if (plan === 'solo_basic') return 'BASIC';
    if (plan === 'solo_pro') return 'PRO';
    if (plan === 'solo_premium') return 'PREMIUM';
    return plan.replace(/_/g, ' ').toUpperCase();
  }

  const [periodEnd, setPeriodEnd] = useState(() => {
    const defaultEnd = currentSub?.currentPeriodEnd
      ? new Date(currentSub.currentPeriodEnd)
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    return defaultEnd.toISOString().split('T')[0];
  });
  
  // Custom overrides — admin can manually bump limits for a specific tenant
  const [customChambers, setCustomChambers] = useState<number>(3);
  const [customAssistants, setCustomAssistants] = useState<number>(3);
  const [customSms, setCustomSms] = useState<number>(10000);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: any = {
        tenantId,
        planType,
        periodEnd: new Date(periodEnd + 'T23:59:59Z').toISOString(),
      };

      // Always send custom override fields so admin can bump limits per tenant
      payload.customChambers = customChambers;
      payload.customAssistants = customAssistants;
      payload.customSms = customSms;

      const res = await fetch('/api/admin/subscriptions/manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update subscription');
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-50/80 backdrop-blur-sm">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl animate-fade-in-up overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-purple-400" />
            <h2 className="text-sm font-bold text-slate-900">{t.subModalTitle}</h2>
          </div>
          <button onClick={onClose} className="text-slate-600 hover:text-slate-900 transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-slate-700">
            Editing subscription for: <span className="text-slate-900 font-bold">{doctorName}</span>
          </p>

          {error && (
            <div className="p-3 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-400 flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Plan Type */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">
              {t.subPlanType}
            </label>
            <select
              value={planType}
              onChange={(e) => setPlanType(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/50"
            >
              {PLAN_OPTIONS.map((p) => (
                <option key={p} value={p}>{formatPlanName(p)}</option>
              ))}
            </select>
          </div>

          {/* Period End */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">
              {t.subPeriodEnd}
            </label>
            <input
              type="date"
              required
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/50"
            />
          </div>

          {/* Custom Limits Override — always shown so admin can tweak per-tenant */}
          <div className="p-3 border border-blue-500/30 bg-blue-500/10 rounded-xl space-y-3">
            <h4 className="text-xs font-bold text-blue-400 uppercase">Custom Limits (Optional Override)</h4>
            <p className="text-[10px] text-slate-700">Add SMS quota specifically for this doctor.</p>

            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-600 uppercase">Add SMS Quota</label>
              <input
                type="number"
                min={0}
                value={customSms}
                onChange={(e) => setCustomSms(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-900 text-xs"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 bg-slate-100 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
            >
              {t.confirmCancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-3 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-purple-500/20"
            >
              {saving ? t.subSaving : t.subSave}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Main Admin Page ────────────────────────────────────────────────────────────
export default function AdminPage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [stats, setStats] = useState<Stats>({ all: 0 });
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [recentLogs, setRecentLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const [statusFilter, setStatusFilter] = useState('active');
  const [page, setPage] = useState(1);

  // Confirm modal state
  const [confirmModal, setConfirmModal] = useState<{
    message: string;
    actionLabel: string;
    variant: 'danger' | 'warning';
    onConfirm: () => void;
  } | null>(null);

  // Subscription modal state
  const [subModal, setSubModal] = useState<{
    tenantId: string;
    doctorName: string;
    currentSub: SubscriptionInfo | null;
  } | null>(null);

  const fetchDoctors = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (statusFilter !== 'all') params.set('status', statusFilter);
      const res = await fetch(`/api/admin/doctors?${params}`);
      if (!res.ok) throw new Error(res.status === 403 ? 'Access denied. Admin only.' : 'Failed to load data');
      const data = await res.json();
      setTenants(data.tenants);
      setStats(data.stats);
      setPagination(data.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  const fetchNotifications = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await fetch('/api/admin/notifications');
      if (res.ok) {
        const data = await res.json();
        setRecentLogs(data.notifications || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (showNotifications && recentLogs.length === 0) {
      fetchNotifications();
    }
  }, [showNotifications, recentLogs.length, fetchNotifications]);

  function requestAction(tenantId: string, action: 'approve' | 'suspend' | 'delete') {
    const messages: Record<string, string> = {
      approve: `Approve this doctor account? Status will change to Active.`,
      suspend: `Suspend this account? The doctor will lose access immediately.`,
      delete: `Permanently delete this doctor account? This cannot be undone.`,
    };
    const labels: Record<string, string> = {
      approve: t.approve,
      suspend: t.suspend,
      delete: t.delete,
    };
    const variants: Record<string, 'danger' | 'warning'> = {
      approve: 'warning',
      suspend: 'warning',
      delete: 'danger',
    };

    setConfirmModal({
      message: messages[action],
      actionLabel: labels[action],
      variant: variants[action],
      onConfirm: () => {
        setConfirmModal(null);
        executeAction(tenantId, action);
      },
    });
  }

  async function executeAction(tenantId: string, action: 'approve' | 'suspend' | 'delete') {
    setActionLoading(tenantId + action);
    try {
      const res = await fetch('/api/admin/doctors', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, action }),
      });
      if (!res.ok) throw new Error('Action failed');
      await fetchDoctors();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setActionLoading(null);
    }
  }

  const statusBadgeColors: Record<string, string> = {
    active: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
    pending: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
    suspended: 'bg-amber-500/15 text-amber-500 border-amber-500/25',
    deleted: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  const statusMap: Record<string, string> = {
    active: t.active,
    pending: t.pending,
    suspended: t.suspended,
    deleted: t.deleted,
  };

  return (
    <div className="space-y-6">
      {/* Confirmation Modal */}
      {confirmModal && (
        <ConfirmModal
          message={confirmModal.message}
          actionLabel={confirmModal.actionLabel}
          variant={confirmModal.variant}
          onConfirm={confirmModal.onConfirm}
          onCancel={() => setConfirmModal(null)}
          t={t}
        />
      )}

      {/* Subscription Modal */}
      {subModal && (
        <SubscriptionModal
          tenantId={subModal.tenantId}
          doctorName={subModal.doctorName}
          currentSub={subModal.currentSub}
          onClose={() => setSubModal(null)}
          onSuccess={() => {
            setSubModal(null);
            setSuccessMsg(t.subSuccess);
            setTimeout(() => setSuccessMsg(null), 3500);
            fetchDoctors();
          }}
          t={t}
        />
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-purple-500" />
            {t.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-1">{t.subtitle}</p>
        </div>
        <div className="flex items-center gap-3 relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2.5 bg-white/80 hover:bg-slate-100 text-slate-700 hover:text-slate-900 rounded-xl border border-slate-200 transition-colors"
            title="Notifications"
          >
            <Bell className="h-4 w-4" />
            {/* The dot only shows if we pretend there are notifications, but we'll leave it for UI flair */}
            <span className="absolute top-1.5 right-1.5 h-2 w-2 bg-purple-500 rounded-full ring-2 ring-slate-900 animate-pulse"></span>
          </button>

          {showNotifications && (
            <div className="absolute top-12 right-0 w-64 sm:w-80 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 overflow-hidden animate-fade-in-up origin-top-right">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900">{lang === 'bn' ? 'সাম্প্রতিক কার্যকলাপ' : 'Recent Activity'}</h3>
              </div>
              <div className="flex flex-col max-h-[300px] overflow-y-auto">
                {logsLoading ? (
                  <div className="p-6 flex justify-center">
                    <div className="animate-spin h-5 w-5 border-2 border-purple-500 border-t-transparent rounded-full" />
                  </div>
                ) : recentLogs.length === 0 ? (
                  <div className="p-6 flex flex-col items-center justify-center text-center gap-3">
                    <div className="p-3 rounded-full bg-slate-100/50 text-slate-600">
                      <Bell className="h-5 w-5" />
                    </div>
                    <p className="text-xs text-slate-700 font-medium">
                      {lang === 'bn' ? 'কোনো নতুন নোটিফিকেশন নেই' : 'No new notifications'}
                    </p>
                  </div>
                ) : (
                  recentLogs.map((log) => (
                    <Link href={log.link} key={log.id} className="block p-3 border-b border-slate-200 hover:bg-slate-100/30 transition-colors">
                      <div className="flex items-start gap-2">
                        {log.type === 'doctor_pending' ? (
                          <div className="mt-0.5 h-2 w-2 rounded-full bg-amber-500" />
                        ) : (
                          <div className="mt-0.5 h-2 w-2 rounded-full bg-blue-500" />
                        )}
                        <div>
                          <p className="text-[11px] font-bold text-slate-800">{log.title}</p>
                          <p className="text-[10px] text-slate-600 mt-0.5">{log.message}</p>
                          <p className="text-[9px] text-slate-500 mt-1">
                            {new Date(log.timestamp).toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    </Link>
                  ))
                )}
              </div>
              <div className="p-2 border-t border-slate-200 bg-slate-50 text-center">
                <Link
                  href="/admin/notifications"
                  className="text-[10px] text-purple-400 hover:text-purple-300 transition-colors inline-block w-full py-1.5 font-semibold"
                >
                  {lang === 'bn' ? 'সব নোটিফিকেশন দেখুন' : 'View All Notifications'}
                </Link>
              </div>
            </div>
          )}

          <button
            onClick={fetchDoctors}
            disabled={loading}
            className="w-fit flex items-center space-x-2 bg-white/80 hover:bg-slate-100 disabled:opacity-50 text-slate-700 hover:text-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 transition-colors text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t.refresh}</span>
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: t.statsAll, val: stats.active || 0, icon: Users, color: 'text-blue-400', bg: 'bg-blue-500/10' },
          { label: t.statsActive, val: stats.active || 0, icon: CheckCircle, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
          { label: t.statsPending, val: stats.pending || 0, icon: PauseCircle, color: 'text-amber-400', bg: 'bg-amber-500/10' },
          { label: t.statsSuspended, val: stats.suspended || 0, icon: XCircle, color: 'text-red-400', bg: 'bg-red-500/10' },
        ].map(({ label, val, icon: Icon, color, bg }) => (
          <div key={label} className="glass-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">{label}</span>
              <div className={`p-1.5 ${bg} rounded-xl`}>
                <Icon className={`h-3.5 w-3.5 ${color}`} />
              </div>
            </div>
            <p className={`text-lg sm:text-xl font-extrabold ${color}`}>{formatDigitsByLanguage(val, lang)}</p>
          </div>
        ))}
      </div>

      {/* Error / Success */}
      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-600 flex items-center gap-2">
          <CheckCircle className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Filters */}
      <div className="flex items-end gap-3">
        <div className="w-64 space-y-1">
          <label className="text-[10px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
            <Filter className="h-3 w-3" />
            {t.filterStatus}
          </label>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50/80 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/50"
          >
            {['active', 'pending', 'suspended', 'deleted'].map((s) => (
              <option key={s} value={s}>{t[s as keyof typeof t] || s.toUpperCase()}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Doctors Table */}
      <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Stethoscope className="h-4 w-4 text-purple-400" />
            {t.doctor}
          </h2>
          <span className="text-[10px] bg-slate-100 text-slate-700 font-bold px-2.5 py-1 rounded-full">
            {pagination.total}
          </span>
        </div>

        {loading && tenants.length === 0 ? (
          <div className="p-5 space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-20 rounded-2xl bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : tenants.length === 0 ? (
          <div className="py-16 text-center">
            <Search className="h-8 w-8 text-slate-700 mx-auto mb-2" />
            <p className="text-xs sm:text-sm text-slate-700 font-medium">{t.noDoctors}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {tenants.map((rec) => {
              const owner = rec.owner;
              const ownerName = lang === 'bn' ? (owner?.nameBn || owner?.nameEn) : owner?.nameEn;
              const displayName = ownerName || owner?.email || owner?.phone || `Tenant ${rec.tenantId.slice(0, 8)}`;
              const initials = displayName.charAt(0).toUpperCase();

              return (
                <div key={rec.tenantId} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-white/20 transition-colors">
                  {/* Avatar & Basic Info */}
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-slate-900 text-sm font-extrabold shrink-0">
                      {initials}
                    </div>
                    
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">{displayName}</p>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded border bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
                          {rec.type === 'Solo Doctor' ? (lang === 'bn' ? 'ডাক্তার' : 'Doctor') : rec.type}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        {owner?.phone && (
                          <span className="text-[10px] text-slate-700 font-semibold">{owner.phone}</span>
                        )}
                        {owner?.email && (
                          <span className="text-[10px] text-slate-600 font-medium">
                            {owner.email}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-[10px] text-slate-600 font-medium flex-wrap">
                        {rec.type === 'Solo Doctor' && rec.doctor?.experience && (
                          <span><b className="text-slate-700">{formatDigitsByLanguage(rec.doctor.experience, lang)}</b> {t.years} {lang === 'bn' ? 'অভিজ্ঞতা' : 'exp.'}</span>
                        )}
                        {rec.type === 'Solo Doctor' && rec.doctor?.bmdcNumber && (
                          <span className="text-slate-600 font-medium">
                            BMDC: <span className="text-slate-700 font-bold">{formatDigitsByLanguage(rec.doctor.bmdcNumber, lang)}</span>
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          <b className="text-slate-700">{formatDigitsByLanguage(rec.totalAppointments, lang)}</b> {t.appointments}
                        </span>
                        <span className={`font-bold ${rec.status === 'active' ? 'text-emerald-400' : 'text-amber-400'}`}>
                          {rec.status === 'active' ? `✓ ${t.active}` : `✗ ${statusMap[rec.status] || rec.status}`}
                        </span>
                        
                        {rec.subscription ? (
                          <span className={`inline-flex items-center gap-1 text-[9px] font-extrabold uppercase px-2 py-0.5 rounded border ${
                            rec.subscription.status === 'active'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : rec.subscription.status === 'trial'
                              ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                              : 'bg-red-500/10 text-red-400 border-red-500/20'
                          }`}>
                            {rec.subscription.status === 'active' && t.subActive}
                            {rec.subscription.status === 'trial' && t.subTrial}
                            {rec.subscription.status === 'expired' && t.subExpired}
                            <span className="text-slate-550 font-semibold normal-case">
                              ({rec.subscription.planType.replace('solo_', '').toUpperCase()})
                            </span>
                          </span>
                        ) : (
                          <span className="text-[9px] bg-slate-850 text-slate-600 border border-slate-805 px-2 py-0.5 rounded font-bold uppercase">
                            {t.subNone}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Status + Actions */}
                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${statusBadgeColors[rec.status] || 'bg-slate-100 text-slate-700'}`}>
                      {statusMap[rec.status] || rec.status}
                    </span>

                    <div className="flex items-center gap-1">
                      {/* Manual subscription button */}
                      <button
                        onClick={() => setSubModal({
                          tenantId: rec.tenantId,
                          doctorName: displayName,
                          currentSub: rec.subscription,
                        })}
                        title={t.manageSub}
                        className="p-2 rounded-xl bg-purple-600/15 hover:bg-purple-600/25 border border-purple-500/25 text-purple-400 transition-all"
                      >
                        <CreditCard className="h-4 w-4" />
                      </button>

                      {rec.status !== 'active' && (
                        <button
                          onClick={() => requestAction(rec.tenantId, 'approve')}
                          disabled={actionLoading === rec.tenantId + 'approve'}
                          title={t.approve}
                          className="p-2 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/25 text-emerald-400 transition-all disabled:opacity-50"
                        >
                          <CheckCircle className="h-4 w-4" />
                        </button>
                      )}
                      {rec.status === 'active' && (
                        <button
                          onClick={() => requestAction(rec.tenantId, 'suspend')}
                          disabled={actionLoading === rec.tenantId + 'suspend'}
                          title={t.suspend}
                          className="p-2 rounded-xl bg-amber-600/15 hover:bg-amber-600/25 border border-amber-500/25 text-amber-400 transition-all disabled:opacity-50"
                        >
                          <PauseCircle className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        onClick={() => requestAction(rec.tenantId, 'delete')}
                        disabled={actionLoading === rec.tenantId + 'delete'}
                        title={t.delete}
                        className="p-2 rounded-xl bg-red-600/15 hover:bg-red-600/25 border border-red-500/25 text-red-500 transition-all disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-between">
            <span className="text-xs text-slate-700 font-medium">
              {t.page} {pagination.page} {t.of} {pagination.totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.page <= 1 || loading}
                className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-200 disabled:opacity-40 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                {t.prev}
              </button>
              <button
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                disabled={pagination.page >= pagination.totalPages || loading}
                className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-200 disabled:opacity-40 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
              >
                {t.next}
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
