'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  RefreshCw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  User,
  Activity,
  Clock,
  Monitor
} from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';

const translations = {
  en: {
    title: 'System Audit Logs',
    subtitle: 'Monitor and trace sensitive administrative activities across the platform.',
    refresh: 'Refresh',
    allEntities: 'All Entities',
    allActions: 'All Actions',
    tenantSettings: 'Tenant Settings',
    systemSettings: 'System Settings',
    subscription: 'Subscription',
    user: 'User',
    actionAdd: 'SMS Quota Added',
    actionDeduct: 'SMS Quota Deducted',
    actionSet: 'SMS Quota Set',
    actionLogin: 'Login',
    actionLogout: 'Logout',
    actionUpdateSetting: 'Update System Setting',
    noLogs: 'No audit logs found.',
    searchPlaceholder: 'Search by Who or Entity ID...',
    logDetails: 'Log Details',
    time: 'Time',
    who: 'Who',
    entity: 'Entity',
    action: 'Action',
    before: 'Before',
    after: 'After',
    page: 'Page',
    of: 'of'
  },
  bn: {
    title: 'সিস্টেম অডিট লগস',
    subtitle: 'প্ল্যাটফর্মের গুরুত্বপূর্ণ প্রশাসনিক কার্যক্রম পর্যবেক্ষণ করুন।',
    refresh: 'রিফ্রেশ',
    allEntities: 'সব এন্টিটি',
    allActions: 'সব অ্যাকশন',
    tenantSettings: 'টেন্যান্ট সেটিংস',
    systemSettings: 'সিস্টেম সেটিংস',
    subscription: 'সাবস্ক্রিপশন',
    user: 'ইউজার',
    actionAdd: 'SMS কোটা যোগ',
    actionDeduct: 'SMS কোটা বিয়োগ',
    actionSet: 'SMS কোটা সেট',
    actionLogin: 'লগইন',
    actionLogout: 'লগআউট',
    actionUpdateSetting: 'সিস্টেম সেটিং আপডেট',
    noLogs: 'কোনো অডিট লগ পাওয়া যায়নি।',
    searchPlaceholder: 'নাম বা আইডি দিয়ে খুঁজুন...',
    logDetails: 'লগের বিস্তারিত',
    time: 'সময়',
    who: 'কে',
    entity: 'এন্টিটি',
    action: 'অ্যাকশন',
    before: 'আগে',
    after: 'পরে',
    page: 'পৃষ্ঠা',
    of: 'এর'
  }
};

interface AuditLog {
  id: string;
  tenantId: string | null;
  who: string;
  action: string;
  entityType: string;
  entityId: string;
  before: any;
  after: any;
  createdAt: string;
  tenantName?: string;
  tenantNameBn?: string;
  ip?: string;
  actorPhone?: string;
  timestamp: string;
}

export default function AdminAuditLogsPage() {
  const { lang } = useLang();
  const t = translations[lang];
  
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/audit-logs?page=${page}&limit=50`, {
        cache: 'no-store'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load logs');
      setLogs(data.logs || []);
      if (data.pagination) setPagination(data.pagination);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-red-500" />
            {t.title}
          </h1>
          <p className="text-slate-700 text-sm mt-1">
            {t.subtitle}
          </p>
        </div>
        
        <button 
          onClick={fetchLogs}
          disabled={loading}
          className="p-2.5 bg-slate-100 hover:bg-slate-100 rounded-xl text-slate-900 transition-colors disabled:opacity-50"
          title={t.refresh}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl flex items-center gap-3">
          <AlertCircle className="h-5 w-5" />
          <p>{error}</p>
        </div>
      )}

      {/* Logs Table */}
      <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50 text-slate-700 border-b border-slate-200 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-6 py-4 whitespace-nowrap">{t.time}</th>
                <th className="px-6 py-4">{t.action}</th>
                <th className="px-6 py-4">{t.entity}</th>
                <th className="px-6 py-4">{t.who}</th>
                <th className="px-6 py-4">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-slate-50">
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-600">
                    <div className="flex flex-col items-center justify-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500 mb-4" />
                      Loading...
                    </div>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-600">
                    {t.noLogs}
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Clock className="h-3 w-3 text-slate-600" />
                        <span>{new Date(log.timestamp).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US')}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100/80 text-xs font-semibold text-slate-700 border border-slate-200">
                        <Activity className="h-3 w-3 text-blue-400" />
                        {log.action}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="font-medium text-[#1E293B] capitalize">{log.entityType}</span>
                        <span className="text-xs text-slate-600 font-mono truncate max-w-[150px]">{log.entityId}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-slate-700" />
                        <span className="font-mono text-xs text-slate-700">{log.actorPhone || 'System/Unknown'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center text-xs text-slate-700 font-mono">
                        <Monitor className="h-3 w-3 mr-1" />
                        {log.ip || 'N/A'}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <p className="text-xs text-slate-700">
            {t.page} <span className="font-bold text-slate-900">{formatDigitsByLanguage(page.toString(), lang)}</span> {t.of}{' '}
            <span className="font-bold text-slate-900">{formatDigitsByLanguage(pagination.totalPages.toString(), lang)}</span>
          </p>
          <div className="flex gap-2">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-100 disabled:opacity-50 text-slate-700 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              disabled={page === pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-100 disabled:opacity-50 text-slate-700 transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
