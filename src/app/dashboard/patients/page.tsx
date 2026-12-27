'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  RefreshCw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Contact,
  User,
  Clock,
  Activity
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslation } from '@/context/LanguageContext';
import { resolvePatientName, formatDigitsByLanguage } from '@/lib/name-helper';
import { useAssistantDoctor } from '@/context/AssistantDoctorContext';
import Link from 'next/link';

interface Patient {
  id: string;
  nameEn: string | null;
  nameBn: string | null;
  age: number | null;
  gender: string | null;
  phone: string | null;
  email: string | null;
  totalVisits: number;
  lastVisit: string | null;
  joinedAt: string;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export default function PatientsDirectoryPage() {
  const router = useRouter();
  const { t, lang } = useTranslation();
  const { selectedDoctorId } = useAssistantDoctor();

  const [patients, setPatients] = useState<Patient[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  // Debounce search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1); // Reset to page 1 on new search
    }, 500);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (selectedDoctorId) params.set('doctorId', selectedDoctorId);

      params.append('_t', Date.now().toString());

      const res = await fetch(`/api/dashboard/patients?${params}`, { cache: 'no-store' });
      
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error('Failed to parse server response');
      }

      if (!res.ok) {
        if (res.status === 403) {
          router.replace('/dashboard');
          return;
        }
        throw new Error(data.error || 'Failed to load patients');
      }
      
      setPatients(data.patients);
      setPagination(data.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error loading patients');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, selectedDoctorId, router]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  function formatDateTime(isoStr: string | null) {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    const dateStr = d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    return formatDigitsByLanguage(dateStr, lang);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
            <Contact className="h-5 w-5 text-blue-600" />
            {t('patients.title') || 'Patient Directory'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-1">{t('patients.subtitle') || 'Manage and view all your past patients.'}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchPatients}
            disabled={loading}
            className="w-fit flex items-center space-x-2 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 hover:text-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 transition-colors text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{t('common.refresh') || 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="glass-card rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-slate-400" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('patients.searchPlaceholder') || 'Search by name or phone number...'}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
          />
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Table Card */}
      <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden">
        {/* Table header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h2 className="text-sm font-bold text-slate-900">{t('patients.listTitle') || 'All Patients'}</h2>
          <span className="text-[10px] bg-slate-200 text-slate-900 font-bold px-2.5 py-1 rounded-full">
            {formatDigitsByLanguage(pagination.total, lang)} {t('patients.totalLabel') || 'Total'}
          </span>
        </div>

        {loading && patients.length === 0 ? (
          <div className="space-y-px">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-16 bg-slate-100 animate-pulse mx-5 my-2 rounded-xl" />
            ))}
          </div>
        ) : patients.length === 0 ? (
          <div className="py-16 text-center">
            <User className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <p className="text-xs sm:text-sm text-slate-700 font-medium">{t('patients.noPatients') || 'No patients found matching your search.'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto overflow-y-hidden">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-700 uppercase tracking-wider bg-slate-50">
                  <th className="px-5 py-3">{t('patients.patientInfo') || 'Patient'}</th>
                  <th className="px-5 py-3 w-40">{t('patients.phone') || 'Phone'}</th>
                  <th className="px-5 py-3 w-32">{t('patients.demographics') || 'Age / Gender'}</th>
                  <th className="px-5 py-3 w-28">{t('patients.totalVisits') || 'Visits'}</th>
                  <th className="px-5 py-3 w-36">{t('patients.lastVisit') || 'Last Visit'}</th>
                  <th className="px-5 py-3 w-24 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {patients.map((p) => {
                  const resolvedName = resolvePatientName(p.nameEn, p.nameBn, lang);
                  const initial = resolvedName.charAt(0).toUpperCase();
                  return (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 font-bold shrink-0 shadow-sm">
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <span className="text-slate-900 font-bold block leading-tight text-sm truncate max-w-[200px]">{resolvedName}</span>
                            <span className="text-[10px] text-slate-500 mt-0.5 block truncate">
                              {t('patients.joined') || 'Joined'}: {formatDateTime(p.joinedAt)}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-mono text-slate-700 font-medium">
                        {p.phone ? formatDigitsByLanguage(p.phone, lang) : '—'}
                      </td>
                      <td className="px-5 py-4 text-slate-700">
                        {p.age ? formatDigitsByLanguage(p.age, lang) : '—'} {p.age ? (lang === 'bn' ? 'বছর' : 'y') : ''} 
                        {p.gender && ` • ${p.gender.charAt(0).toUpperCase() + p.gender.slice(1)}`}
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center justify-center min-w-[2rem] px-1.5 h-6 rounded-md bg-emerald-50 text-emerald-600 font-bold border border-emerald-100">
                          {formatDigitsByLanguage(p.totalVisits, lang)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-700">
                        <span className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {formatDateTime(p.lastVisit)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link 
                          href={`/dashboard/patients/${p.id}/history`} 
                          className="inline-flex items-center justify-center p-2 text-blue-600 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors border border-transparent hover:border-blue-100"
                          title="View Medical History"
                        >
                          <Activity className="h-4.5 w-4.5" />
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-between">
            <span className="text-xs text-slate-700 font-medium">
              {t('common.page') || 'Page'} {formatDigitsByLanguage(pagination.page, lang)} {t('common.of') || 'of'} {formatDigitsByLanguage(pagination.totalPages, lang)}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.page <= 1 || loading}
                className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 disabled:opacity-40 text-slate-900 text-xs font-semibold rounded-xl transition-colors shadow-sm"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                {t('common.prev') || 'Prev'}
              </button>
              <button
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                disabled={pagination.page >= pagination.totalPages || loading}
                className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 disabled:opacity-40 text-slate-900 text-xs font-semibold rounded-xl transition-colors shadow-sm"
              >
                {t('common.next') || 'Next'}
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
