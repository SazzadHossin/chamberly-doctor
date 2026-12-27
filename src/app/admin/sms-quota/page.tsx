'use client';

import { useState, useEffect } from 'react';
import {
  MessageSquare,
  Search,
  Plus,
  Minus,
  Edit2,
  CheckCircle,
  AlertCircle,
  Loader2,
  X,
  CreditCard,
  RefreshCw,
} from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';

const translations = {
  en: {
    title: 'SMS Quota Manager',
    subtitle: 'Monitor and manage SMS credits for each doctor.',
    searchPlaceholder: 'Search by doctor name or BMDC number...',
    doctorCol: 'Doctor',
    phoneCol: 'Phone Number',
    bmdcCol: 'BMDC',
    balanceCol: 'SMS Balance',
    actionCol: 'Actions',
    adjustTitle: 'Adjust SMS Quota',
    adjustDesc: 'Add, deduct, or set a new balance for',
    amountLabel: 'Amount',
    actionAdd: 'Add Credits',
    actionDeduct: 'Deduct Credits',
    actionSet: 'Set Exact Balance',
    cancel: 'Cancel',
    save: 'Confirm Action',
    loading: 'Loading...',
    success: 'SMS Quota updated successfully.',
    error: 'Failed to update SMS quota.',
    refresh: 'Refresh List',
    adjust: 'Adjust',
    currentBalance: 'Current Balance:',
    addLabel: 'Add',
    deductLabel: 'Deduct',
    exactLabel: 'Exact',
  },
  bn: {
    title: 'SMS কোটা ম্যানেজার',
    subtitle: 'ডাক্তারদের SMS ক্রেডিট ব্যালেন্স দেখুন এবং অ্যাডজাস্ট করুন।',
    searchPlaceholder: 'ডাক্তারের নাম বা BMDC নম্বর দিয়ে খুঁজুন...',
    doctorCol: 'ডাক্তার',
    phoneCol: 'মোবাইল নম্বর',
    bmdcCol: 'BMDC নম্বর',
    balanceCol: 'SMS ব্যালেন্স',
    actionCol: 'অ্যাকশন',
    adjustTitle: 'SMS কোটা অ্যাডজাস্ট করুন',
    adjustDesc: 'নিচের ডাক্তারের জন্য ক্রেডিট যোগ করুন, কাটুন অথবা নতুন ব্যালেন্স সেট করুন:',
    amountLabel: 'পরিমাণ',
    actionAdd: 'ক্রেডিট যোগ করুন',
    actionDeduct: 'ক্রেডিট কাটুন',
    actionSet: 'নতুন ব্যালেন্স সেট করুন',
    cancel: 'বাতিল',
    save: 'নিশ্চিত করুন',
    loading: 'লোড হচ্ছে...',
    success: 'SMS কোটা সফলভাবে আপডেট হয়েছে।',
    error: 'SMS কোটা আপডেট করতে সমস্যা হয়েছে।',
    refresh: 'রিফ্রেশ করুন',
    adjust: 'অ্যাডজাস্ট',
    currentBalance: 'বর্তমান ব্যালেন্স:',
    addLabel: 'যোগ',
    deductLabel: 'বিয়োগ',
    exactLabel: 'সরাসরি',
  },
};

type TenantQuota = {
  tenantId: string;
  doctorNameEn: string;
  doctorNameBn: string;
  bmdcNumber: string | null;
  phone: string | null;
  smsBalance: number;
};

export default function SmsQuotaPage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [tenants, setTenants] = useState<TenantQuota[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<TenantQuota | null>(null);
  const [actionType, setActionType] = useState<'add' | 'deduct' | 'set'>('add');
  const [amount, setAmount] = useState<number | ''>('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchTenants = async (p: number, s: string, tType: 'solo_doctor') => {
    try {
      setLoading(true);
      const res = await fetch(`/api/admin/sms-quota?page=${p}&search=${encodeURIComponent(s)}&type=${tType}`);
      const data = await res.json();
      if (res.ok) {
        // Deduplicate by tenantId to prevent React key collision
        const seen = new Map<string, TenantQuota>();
        for (const item of data.tenants as TenantQuota[]) {
          if (!seen.has(item.tenantId)) seen.set(item.tenantId, item);
        }
        setTenants(Array.from(seen.values()));
        setTotalPages(data.pagination.totalPages);
        setPage(data.pagination.page);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Debounced fetch on search change
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTenants(1, search, 'solo_doctor');
    }, 400);
    return () => clearTimeout(timer);
     
  }, [search]);

  const handleAdjustClick = (tenant: TenantQuota) => {
    setSelectedTenant(tenant);
    setActionType('add');
    setAmount('');
    setMessage(null);
    setModalOpen(true);
  };

  const handleSaveAction = async () => {
    if (!selectedTenant || amount === '' || amount < 0) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/sms-quota', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: selectedTenant.tenantId,
          action: actionType,
          amount: Number(amount),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ type: 'success', text: t.success });
        setTenants((prev) =>
          prev.map((tn) =>
            tn.tenantId === selectedTenant.tenantId ? { ...tn, smsBalance: data.newBalance } : tn
          )
        );
        setTimeout(() => setModalOpen(false), 1500);
      } else {
        setMessage({ type: 'error', text: data.error || t.error });
      }
    } catch {
      setMessage({ type: 'error', text: t.error });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <MessageSquare className="h-6 w-6 text-blue-500" />
            {t.title}
          </h1>
          <p className="text-sm text-slate-700 mt-1 font-medium">{t.subtitle}</p>
        </div>
        <button
          onClick={() => { setRefreshing(true); fetchTenants(page, search, 'solo_doctor'); }}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-900 text-xs font-bold rounded-xl transition-colors shrink-0"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-blue-500' : 'text-slate-700'}`} />
          {t.refresh}
        </button>
      </div>



      {/* Search Bar */}
      <div className="glass-card rounded-2xl border border-slate-200 p-2 flex items-center gap-3">
        <Search className="h-5 w-5 text-slate-600 ml-2 shrink-0" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="w-full bg-transparent border-none text-sm text-slate-900 placeholder-slate-500 focus:outline-none focus:ring-0 py-2"
        />
      </div>

      {/* Tenants Table */}
      <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="bg-white/80 text-xs font-bold text-slate-700 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">{t.doctorCol}</th>
                <th className="px-6 py-4">{t.phoneCol}</th>
                <th className="px-6 py-4">{t.bmdcCol}</th>
                <th className="px-6 py-4 text-center">{t.balanceCol}</th>
                <th className="px-6 py-4 text-right">{t.actionCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-slate-50">
              {loading && !refreshing ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-slate-700">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                    {t.loading}
                  </td>
                </tr>
              ) : tenants.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-slate-600 font-medium">
                    No results found.
                  </td>
                </tr>
              ) : (
                tenants.map((tenant) => (
                  <tr key={tenant.tenantId} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-semibold text-slate-900">
                      {lang === 'bn' ? tenant.doctorNameBn : tenant.doctorNameEn}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs">
                      {formatDigitsByLanguage(tenant.phone || 'N/A', lang)}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-blue-400">
                      {formatDigitsByLanguage(tenant.bmdcNumber || 'N/A', lang)}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-flex items-center justify-center px-2.5 py-1 rounded-full text-xs font-bold border ${(tenant.smsBalance || 0) > 100 ? 'bg-emerald-950/30 text-emerald-400 border-emerald-900/50' : (tenant.smsBalance || 0) > 0 ? 'bg-amber-950/30 text-amber-400 border-amber-900/50' : 'bg-red-950/30 text-red-400 border-red-900/50'}`}>
                        {formatDigitsByLanguage((tenant.smsBalance || 0).toString(), lang)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleAdjustClick(tenant)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600/10 hover:bg-blue-600/20 text-blue-500 hover:text-blue-400 text-xs font-bold rounded-lg transition-colors border border-blue-900/30"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        {t.adjust}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-t border-slate-200">
            <button
              onClick={() => {
                const newPage = page - 1;
                setPage(newPage);
                fetchTenants(newPage, search, 'solo_doctor');
              }}
              disabled={page === 1}
              className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold disabled:opacity-50 text-slate-900 hover:bg-slate-100"
            >
              Previous
            </button>
            <span className="text-xs text-slate-700 font-medium">
              Page {formatDigitsByLanguage(page.toString(), lang)} of {formatDigitsByLanguage(totalPages.toString(), lang)}
            </span>
            <button
              onClick={() => {
                const newPage = page + 1;
                setPage(newPage);
                fetchTenants(newPage, search, 'solo_doctor');
              }}
              disabled={page === totalPages}
              className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold disabled:opacity-50 text-slate-900 hover:bg-slate-100"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Adjust Modal Overlay */}
      {modalOpen && selectedTenant && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-white/60 backdrop-blur-sm p-4">
          <div className="glass-card w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-blue-500" />
                {t.adjustTitle}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 hover:text-slate-900 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-5">
              <div className="text-xs text-slate-700 font-medium text-center">
                {t.adjustDesc}
                <div className="text-base text-slate-900 font-bold mt-1">
                  {lang === 'bn' ? selectedTenant.doctorNameBn : selectedTenant.doctorNameEn}
                </div>
                <div className="text-blue-400 font-mono mt-0.5">
                  {t.currentBalance} {formatDigitsByLanguage((selectedTenant.smsBalance || 0).toString(), lang)}
                </div>
              </div>

              {message && (
                <div className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${message.type === 'success' ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-900/50' : 'bg-red-950/40 text-red-400 border border-red-900/50'}`}>
                  {message.type === 'success' ? <CheckCircle className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                  {message.text}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => setActionType('add')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors flex flex-col items-center justify-center gap-1 ${actionType === 'add' ? 'bg-emerald-950/30 border-emerald-500/50 text-emerald-400' : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-200'}`}
                >
                  <Plus className="h-4 w-4" />
                  {t.addLabel}
                </button>
                <button
                  onClick={() => setActionType('deduct')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors flex flex-col items-center justify-center gap-1 ${actionType === 'deduct' ? 'bg-red-950/30 border-red-500/50 text-red-400' : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-200'}`}
                >
                  <Minus className="h-4 w-4" />
                  {t.deductLabel}
                </button>
                <button
                  onClick={() => setActionType('set')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors flex flex-col items-center justify-center gap-1 ${actionType === 'set' ? 'bg-blue-950/30 border-blue-500/50 text-blue-400' : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-200'}`}
                >
                  <Edit2 className="h-4 w-4" />
                  {t.exactLabel}
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">{t.amountLabel}</label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="e.g. 500"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-4 pr-12 py-2.5 text-sm text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all font-mono"
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-600 pointer-events-none bg-slate-50/80 px-1">
                    SMS
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={() => setModalOpen(false)}
                  className="flex-1 py-2.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl transition-colors border border-slate-200"
                >
                  {t.cancel}
                </button>
                <button
                  onClick={handleSaveAction}
                  disabled={saving || amount === '' || amount < 0}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-white text-xs font-bold rounded-xl transition-colors ${actionType === 'add' ? 'bg-emerald-600 hover:bg-emerald-500' : actionType === 'deduct' ? 'bg-red-600 hover:bg-red-500' : 'bg-blue-600 hover:bg-blue-500'} disabled:opacity-60`}
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {t.save}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
