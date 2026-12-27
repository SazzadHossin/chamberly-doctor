'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/context/LanguageContext';
import { useRouter } from 'next/navigation';
import {
  FileText,
  RefreshCw,
  AlertCircle,
  Eye,
  Printer,
  Calendar,
  User,
  Users,
  Settings,
  Plus,
  ArrowRight,
} from 'lucide-react';
import { resolvePatientName, formatDigitsByLanguage } from '@/lib/name-helper';

interface PrescriptionHistoryItem {
  id: string;
  appointment_id: string | null;
  patient_id: string;
  created_at: string;
  patient?: {
    name_en: string | null;
    name_bn: string | null;
  };
  appointment?: {
    slot_time: string;
    chamber: {
      name_en: string;
      name_bn: string;
    } | null;
  } | null;
  items: Array<{
    medicine?: {
      brand_name: string;
    };
    custom_medicine_name?: string;
  }>;
  investigations: Array<{
    investigation?: {
      name_en: string;
    };
    custom_test_name?: string;
  }>;
}

export default function PrescriptionsHistoryPage() {
  const { t, lang } = useTranslation();
  const router = useRouter();
  
  const [prescriptions, setPrescriptions] = useState<PrescriptionHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isDoctor, setIsDoctor] = useState(false);

  useEffect(() => {
    import('@/lib/auth-client').then(({ fetchAuthPayload }) => {
      fetchAuthPayload().then((auth) => {
        if (auth?.role === 'doctor') setIsDoctor(true);
      });
    });
  }, []);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/dashboard/prescriptions/history');
      if (!res.ok) {
        if (res.status === 403) {
          router.replace('/dashboard');
          return;
        }
        throw new Error('Failed to fetch prescription history');
      }
      const data = await res.json();
      setPrescriptions(data.prescriptions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  function formatDate(iso: string) {
    const dateObj = new Date(iso);
    const dateStr = lang === 'en'
      ? dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : dateObj.toLocaleDateString('bn-BD', { month: 'short', day: 'numeric', year: 'numeric' });
    return formatDigitsByLanguage(dateStr, lang);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-600" />
            {lang === 'en' ? 'Prescriptions' : 'প্রেসক্রিপশন'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {lang === 'en' 
              ? 'Browse your previously written digital prescriptions.' 
              : 'আপনার পূর্বে লেখা ডিজিটাল প্রেসক্রিপশন সমূহের তালিকা দেখুন।'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isDoctor && (
            <button
              onClick={() => router.push('/dashboard/settings/prescription')}
              className="w-fit flex items-center space-x-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-4 py-2.5 rounded-xl border border-indigo-200 transition-colors text-xs font-semibold"
            >
              <Settings className="h-4 w-4" />
              <span>{lang === 'en' ? 'Layout Settings' : 'লেআউট সেটিংস'}</span>
            </button>
          )}
          <button
            onClick={() => router.push('/dashboard/queue')}
            className="w-fit flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-blue-500/20 text-xs font-semibold"
          >
            <Users className="h-4 w-4" />
            <span>{lang === 'en' ? 'Select Patient (Queue)' : 'সিরিয়াল থেকে রোগী নিন'}</span>
          </button>
          <button
            onClick={fetchHistory}
            disabled={loading}
            className="w-fit flex items-center space-x-2 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 hover:text-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 transition-colors text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{lang === 'en' ? 'Refresh' : 'রিফ্রেশ করুন'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs sm:text-sm text-red-600 flex items-start space-x-2.5">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-600 flex flex-col items-center">
            <RefreshCw className="h-8 w-8 animate-spin mb-4 text-blue-600" />
            <p className="text-sm font-medium">{lang === 'en' ? 'Loading...' : 'লোড হচ্ছে...'}</p>
          </div>
        ) : prescriptions.length === 0 ? (
          <div className="py-16 text-center">
            <FileText className="h-10 w-10 text-slate-400 mx-auto mb-4" />
            <h3 className="text-sm font-bold text-slate-900">
              {lang === 'en' ? 'No Prescriptions Found' : 'কোনো প্রেসক্রিপশন পাওয়া যায়নি'}
            </h3>
            <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto mb-6">
              {lang === 'en' 
                ? "You haven't generated any digital prescriptions yet. Write a prescription from the Queue or Appointments tab." 
                : "আপনি এখনও কোনো ডিজিটাল প্রেসক্রিপশন তৈরি করেননি। কিউ বা অ্যাপয়েন্টমেন্ট ট্যাব থেকে প্রেসক্রিপশন লিখুন।"}
            </p>
            <button
              onClick={() => router.push('/dashboard/queue')}
              className="inline-flex items-center space-x-2 bg-blue-600 hover:bg-blue-500 text-white px-5 py-2.5 rounded-xl transition-all shadow-lg shadow-blue-500/20 text-xs font-bold"
            >
              <span>{lang === 'en' ? 'Go to Queue Management' : 'কিউ ম্যানেজমেন্টে যান'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] sm:text-xs font-bold text-slate-700 uppercase tracking-wider bg-slate-50">
                  <th className="px-5 py-4 w-32">{lang === 'en' ? 'Date' : 'তারিখ'}</th>
                  <th className="px-5 py-4">{lang === 'en' ? 'Patient' : 'রোগী'}</th>
                  <th className="px-5 py-4 w-40">{lang === 'en' ? 'Rx Overview' : 'প্রেসক্রিপশন বিবরণ'}</th>
                  <th className="px-5 py-4 w-40">{lang === 'en' ? 'Actions' : 'অ্যাকশন'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs sm:text-sm">
                {prescriptions.map((rx) => (
                  <tr key={rx.id} className="hover:bg-slate-50 transition-colors group">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 text-slate-900">
                        <Calendar className="h-3.5 w-3.5 text-slate-500" />
                        <span className="font-semibold">{formatDate(rx.created_at)}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 font-bold shrink-0">
                          <User className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="font-bold text-slate-900">
                            {rx.patient 
                              ? resolvePatientName(rx.patient.name_en, rx.patient.name_bn, lang) 
                              : (lang === 'en' ? 'Unknown Patient' : 'অজানা রোগী')}
                          </div>
                          {rx.appointment?.chamber && (
                            <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                              {lang === 'bn' ? rx.appointment.chamber.name_bn || rx.appointment.chamber.name_en : rx.appointment.chamber.name_en}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-col space-y-1">
                        <span className="text-[10px] bg-indigo-50 text-indigo-600 font-bold px-2 py-0.5 rounded-full w-fit">
                          {formatDigitsByLanguage(rx.items.length, lang)} {lang === 'en' ? 'Medicines' : 'টি ওষুধ'}
                        </span>
                        {rx.investigations.length > 0 && (
                          <span className="text-[10px] bg-emerald-50 text-emerald-600 font-bold px-2 py-0.5 rounded-full w-fit">
                            {formatDigitsByLanguage(rx.investigations.length, lang)} {lang === 'en' ? 'Tests' : 'টি টেস্ট'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        {rx.appointment_id ? (
                          <button
                            onClick={() => router.push(`/dashboard/prescriptions/${rx.appointment_id}`)}
                            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
                            title={lang === 'en' ? 'Edit Prescription' : 'প্রেসক্রিপশন এডিট করুন'}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                        ) : null}
                        {rx.appointment_id ? (
                          <button
                            onClick={() => window.open(`/dashboard/prescriptions/${rx.appointment_id}/print`, '_blank')}
                            className="p-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors border border-blue-200"
                            title={lang === 'en' ? 'Print Prescription' : 'প্রেসক্রিপশন প্রিন্ট করুন'}
                          >
                            <Printer className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

