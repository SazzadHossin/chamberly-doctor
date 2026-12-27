'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Globe,
  RefreshCw,
  AlertCircle,
  Search,
  CheckCircle,
  XCircle,
  PauseCircle,
  ChevronLeft,
  ChevronRight,
  Filter,
  CreditCard,
  AlertTriangle,
  User,
  Stethoscope,
  Trash2
} from 'lucide-react';
import Link from 'next/link';
import { useLang } from '@/context/LanguageContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';

const translations = {
  en: {
    title: 'Doctor Management',
    subtitle: 'Review and manage all registered solo doctor tenants.',
    addDoctor: 'Add Doctor',
    refresh: 'Refresh',
    filterStatus: 'Filter by Status',
    all: 'All Doctors',
    active: 'Active',
    pending: 'Pending Review',
    suspended: 'Suspended',
    deleted: 'Deleted',
    noDoctors: 'No solo doctor accounts found.',
    doctorList: 'Doctors List',
    total: 'Total',
    chambers: 'Chambers',
    actions: 'Actions',
    approve: 'Approve',
    suspend: 'Suspend',
    delete: 'Delete',
    manageSub: 'Manage Sub',
    prev: 'Prev',
    next: 'Next',
    page: 'Page',
    of: 'of',
    subTrial: 'Trial',
    subActive: 'Active Plan',
    subExpired: 'Expired',
    subNone: 'No Subscription',
    confirmTitle: 'Confirm Action',
    confirmCancel: 'Cancel',
    confirmProceed: 'Confirm',
    subModalTitle: 'Manual Subscription Override',
    subPlanType: 'Plan Type',
    subPeriodEnd: 'Subscription End Date',
    subSave: 'Save Changes',
    subSaving: 'Saving...',
    subSuccess: 'Subscription updated successfully.',
  },
  bn: {
    title: 'ডাক্তার ম্যানেজমেন্ট',
    subtitle: 'নিবন্ধিত সব সোলো ডাক্তার টেন্যান্ট পরিচালনা করুন।',
    addDoctor: 'ডাক্তার যোগ করুন',
    refresh: 'রিফ্রেশ',
    filterStatus: 'অবস্থা অনুযায়ী ফিল্টার',
    all: 'সব ডাক্তার',
    active: 'সক্রিয়',
    pending: 'পর্যালোচনাধীন',
    suspended: 'স্থগিত',
    deleted: 'মুছে ফেলা হয়েছে',
    noDoctors: 'কোনো সোলো ডক্টর অ্যাকাউন্ট পাওয়া যায়নি।',
    doctorList: 'ডাক্তার তালিকা',
    total: 'মোট',
    chambers: 'চেম্বার',
    actions: 'অ্যাকশন',
    approve: 'অনুমোদন',
    suspend: 'স্থগিত',
    delete: 'মুছে ফেলুন',
    manageSub: 'সাবস্ক্রিপশন',
    prev: 'আগের',
    next: 'পরের',
    page: 'পৃষ্ঠা',
    of: '/',
    subTrial: 'ট্রায়াল',
    subActive: 'সক্রিয় প্ল্যান',
    subExpired: 'মেয়াদোত্তীর্ণ',
    subNone: 'সাবস্ক্রিপশন নেই',
    confirmTitle: 'নিশ্চিত করুন',
    confirmCancel: 'বাতিল',
    confirmProceed: 'নিশ্চিত',
    subModalTitle: 'ম্যানুয়াল সাবস্ক্রিপশন আপডেট',
    subPlanType: 'প্ল্যানের ধরন',
    subPeriodEnd: 'সাবস্ক্রিপশন শেষের তারিখ',
    subSave: 'পরিবর্তন সংরক্ষণ',
    subSaving: 'সংরক্ষণ হচ্ছে...',
    subSuccess: 'সাবস্ক্রিপশন সফলভাবে আপডেট হয়েছে।',
  },
};

interface DoctorRecord {
  tenantId: string;
  type: string;
  status: string;
  owner: {
    nameEn: string | null;
    nameBn: string | null;
    phone: string | null;
    email: string | null;
  };
  doctor: {
    bmdcNumber: string | null;
  } | null;
  stats: {
    totalChambers: number;
  };
  subscription: {
    status: string;
    planType: string;
    currentPeriodEnd: string;
  } | null;
}

// ── Reusable Confirmation Modal ────────────────────────────────────────────────
function ConfirmModal({ message, actionLabel, variant, onConfirm, onCancel, t }: any) {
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
          <button onClick={onCancel} className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl">
            {t.confirmCancel}
          </button>
          <button onClick={onConfirm} className={`flex-1 py-2.5 text-slate-900 text-xs font-bold rounded-xl shadow-lg ${dangerColors}`}>
            {actionLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Manual Subscription Modal ─────────────────────────────────────────────────
const PLAN_OPTIONS = ['trial', 'solo_basic', 'solo_pro', 'solo_premium'];

function SubscriptionModal({ tenantId, doctorName, currentSub, onClose, onSuccess, t }: any) {
  const [planType, setPlanType] = useState(currentSub?.planType || 'solo_basic');
  const [periodEnd, setPeriodEnd] = useState(() => {
    const defaultEnd = currentSub?.currentPeriodEnd ? new Date(currentSub.currentPeriodEnd) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    return defaultEnd.toISOString().split('T')[0];
  });
  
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
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-purple-400" />
            <h2 className="text-sm font-bold text-slate-900">{t.subModalTitle}</h2>
          </div>
          <button onClick={onClose} className="text-slate-600 hover:text-slate-900 transition-colors">
            <XCircle className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-slate-700">Doctor: <span className="text-slate-900 font-bold">{doctorName}</span></p>
          {error && <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600">{error}</div>}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">{t.subPlanType}</label>
            <select value={planType} onChange={(e) => setPlanType(e.target.value)} className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-xs">
              {PLAN_OPTIONS.map((p) => <option key={p} value={p}>{p.replace('solo_', '').replace(/_/g, ' ').toUpperCase()}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">{t.subPeriodEnd}</label>
            <input type="date" required value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} min={new Date().toISOString().split('T')[0]} className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-xs" />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-3 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl">{t.confirmCancel}</button>
            <button type="submit" disabled={saving} className="flex-1 py-3 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl">{saving ? t.subSaving : t.subSave}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminSoloDoctorsPage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [doctors, setDoctors] = useState<DoctorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });

  const [confirmModal, setConfirmModal] = useState<any>(null);
  const [subModal, setSubModal] = useState<any>(null);

  const fetchDoctors = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (statusFilter !== 'all') params.set('status', statusFilter);
      
      const res = await fetch(`/api/admin/doctors?${params}`);
      if (!res.ok) throw new Error('Failed to fetch doctors');
      
      const data = await res.json();
      setDoctors(data.tenants);
      setPagination(data.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error loading solo doctors');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  function requestAction(tenantId: string, action: 'approve' | 'suspend' | 'delete') {
    const labels: any = { approve: t.approve, suspend: t.suspend, delete: t.delete };
    const variants: any = { approve: 'warning', suspend: 'warning', delete: 'danger' };
    setConfirmModal({
      message: `Are you sure you want to ${action} this doctor?`,
      actionLabel: labels[action],
      variant: variants[action],
      onConfirm: () => {
        setConfirmModal(null);
        executeAction(tenantId, action);
      },
    });
  }

  async function executeAction(tenantId: string, action: string) {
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

  const statusMap: Record<string, string> = {
    active: t.active,
    pending: t.pending,
    suspended: t.suspended,
    deleted: t.deleted,
  };

  return (
    <div className="space-y-6">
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
            <User className="h-5 w-5 text-purple-500" />
            {t.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-1">{t.subtitle}</p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/admin/add-doctor"
            className="w-fit flex items-center space-x-2 bg-purple-600 hover:bg-purple-500 text-white px-4 py-2.5 rounded-xl transition-colors text-xs font-semibold shadow-lg shadow-purple-500/20"
          >
            <Stethoscope className="h-3.5 w-3.5" />
            <span>{t.addDoctor}</span>
          </Link>
          <button
            onClick={fetchDoctors}
            disabled={loading}
            className="flex items-center space-x-2 bg-white/80 hover:bg-slate-100 disabled:opacity-50 text-slate-700 hover:text-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 transition-colors text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t.refresh}</span>
          </button>
        </div>
      </div>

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
            {['all', 'active', 'pending', 'suspended', 'deleted'].map((s) => (
              <option key={s} value={s}>{t[s as keyof typeof t] || s.toUpperCase()}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Doctors Table */}
      <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <User className="h-4 w-4 text-purple-400" />
            {t.doctorList}
          </h2>
          <span className="text-[10px] bg-slate-100 text-slate-700 font-bold px-2.5 py-1 rounded-full">
            {formatDigitsByLanguage(pagination.total, lang)} {t.total}
          </span>
        </div>

        {loading && doctors.length === 0 ? (
          <div className="p-5 space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-20 rounded-2xl bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : doctors.length === 0 ? (
          <div className="py-16 text-center">
            <Search className="h-8 w-8 text-slate-700 mx-auto mb-2" />
            <p className="text-xs sm:text-sm text-slate-700 font-medium">{t.noDoctors}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {doctors.map((rec) => {
              const displayName = lang === 'bn' ? (rec.owner.nameBn || rec.owner.nameEn) : rec.owner.nameEn;
              const initials = displayName ? displayName.charAt(0).toUpperCase() : '?';

              return (
                <div key={rec.tenantId} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-white/20 transition-colors">
                  {/* Basic Info */}
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-slate-900 text-sm font-extrabold shrink-0 shadow-lg shadow-indigo-500/20">
                      {initials}
                    </div>
                    
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">{displayName}</p>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        {rec.doctor?.bmdcNumber && (
                          <span className="text-[10px] text-blue-400 font-mono bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
                            {formatDigitsByLanguage(rec.doctor.bmdcNumber, lang)}
                          </span>
                        )}
                        {rec.owner.phone && (
                          <span className="text-[10px] text-slate-600 font-medium">
                            {formatDigitsByLanguage(rec.owner.phone, lang)}
                          </span>
                        )}
                        {rec.owner.email && (
                          <span className="text-[10px] text-slate-600 font-medium">
                            {rec.owner.email}
                          </span>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-3 mt-1.5 text-[10px] text-slate-600 font-medium flex-wrap">
                        <span className="flex items-center gap-1">
                          <Globe className="h-3 w-3" />
                          <b className="text-slate-700">{formatDigitsByLanguage(rec.stats.totalChambers, lang)}</b> {t.chambers}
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
                            <span className="text-slate-550 font-semibold normal-case">({rec.subscription.planType})</span>
                          </span>
                        ) : (
                          <span className="text-[9px] font-extrabold text-slate-600 uppercase px-2 py-0.5 rounded border border-slate-200 bg-slate-100">
                            {t.subNone}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* Manual subscription */}
                    <button
                      onClick={() => setSubModal({ tenantId: rec.tenantId, doctorName: displayName, currentSub: rec.subscription })}
                      title={t.manageSub}
                      className="p-2 rounded-xl bg-purple-600/15 hover:bg-purple-600/25 border border-purple-500/25 text-purple-400 transition-all"
                    >
                      <CreditCard className="h-4 w-4" />
                    </button>
                    {/* Approve — shown when not active */}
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
                    {/* Suspend — shown only when active */}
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
                    {/* Delete — always available unless already deleted (but deleted ones won't show) */}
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
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
            <span className="text-xs text-slate-600 font-medium">
              {t.page} <b className="text-slate-900">{formatDigitsByLanguage(pagination.page, lang)}</b> {t.of} <b className="text-slate-900">{formatDigitsByLanguage(pagination.totalPages, lang)}</b>
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-100 disabled:opacity-50 text-slate-700 transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))}
                disabled={page === pagination.totalPages}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-100 disabled:opacity-50 text-slate-700 transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
