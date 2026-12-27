'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useLang } from '@/context/LanguageContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';
import { Calendar, Stethoscope, Printer, Activity, User, Users } from 'lucide-react';

interface RecordItem {
  id: string;
  doctorNameEn: string;
  doctorNameBn: string | null;
  specialty: string;
  created_at: string;
  patientName: string;
  relationship: string;
  isPrimary: boolean;
}

const translations = {
  en: {
    recordsTitle: 'Medical Records',
    recordsSubtitle: 'View and download your past prescriptions.',
    noRecords: 'No medical records found.',
    viewPrescription: 'View / Download',
    allMonths: 'All Months',
    filterByMonth: 'Filter by Month',
    patient: 'Patient',
    specialties: {
      'Cardiology': 'Cardiology',
      'Neurology': 'Neurology',
      'Pediatrics': 'Pediatrics',
      'Orthopedics': 'Orthopedics',
      'Dermatology': 'Dermatology',
      'General Medicine': 'General Medicine',
      'Gynecology': 'Gynecology',
      'Ophthalmology': 'Ophthalmology',
      'Dental': 'Dental',
    },
  },
  bn: {
    recordsTitle: 'মেডিকেল রেকর্ডস',
    recordsSubtitle: 'আপনার পুরানো প্রেসক্রিপশন দেখুন এবং ডাউনলোড করুন।',
    noRecords: 'কোনো মেডিকেল রেকর্ড পাওয়া যায়নি।',
    viewPrescription: 'দেখুন / ডাউনলোড করুন',
    allMonths: 'সব মাস',
    filterByMonth: 'মাস সিলেক্ট করুন',
    patient: 'রোগী',
    specialties: {
      'Cardiology': 'হৃদরোগ বিশেষজ্ঞ',
      'Neurology': 'স্নায়ুরোগ বিশেষজ্ঞ',
      'Pediatrics': 'শিশু বিশেষজ্ঞ',
      'Orthopedics': 'হাড় ও জোড়া বিশেষজ্ঞ',
      'Dermatology': 'চর্মরোগ বিশেষজ্ঞ',
      'General Medicine': 'জেনারেল মেডিসিন',
      'Gynecology': 'স্ত্রীরোগ বিশেষজ্ঞ',
      'Ophthalmology': 'চক্ষু বিশেষজ্ঞ',
      'Dental': 'দন্ত চিকিৎসক',
    },
  }
};

export default function RecordsPage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [records, setRecords] = useState<RecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/portal/records');
      if (!res.ok) throw new Error('Failed to load records');
      const data = await res.json();
      setRecords(data.records || []);
    } catch {
      setError(lang === 'en' ? 'Failed to fetch medical records.' : 'মেডিক্যাল রেকর্ডস লোড করতে ব্যর্থ।');
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  // Extract unique Year-Month combinations for the dropdown
  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    records.forEach(rec => {
      const d = new Date(rec.created_at);
      const yyyy_mm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.add(yyyy_mm);
    });
    return Array.from(months).sort().reverse(); // Newest first
  }, [records]);

  // Format YYYY-MM to readable text (e.g., September 2026)
  const formatMonthLabel = (yyyy_mm: string) => {
    const [y, m] = yyyy_mm.split('-');
    const d = new Date(parseInt(y), parseInt(m) - 1, 1);
    const locale = lang === 'bn' ? 'bn-BD' : 'en-US';
    const monthName = d.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    return formatDigitsByLanguage(monthName, lang);
  };

  // Filter records based on selected month
  const filteredRecords = useMemo(() => {
    if (selectedMonth === 'all') return records;
    return records.filter(rec => {
      const d = new Date(rec.created_at);
      const yyyy_mm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return yyyy_mm === selectedMonth;
    });
  }, [records, selectedMonth]);

  function formatTime(isoString: string) {
    const d = new Date(isoString);
    const locale = lang === 'bn' ? 'bn-BD' : 'en-US';
    const datePart = d.toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' });
    const timePart = d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: true });
    const formatted = lang === 'bn' ? `${datePart} - ${timePart}` : `${datePart} at ${timePart}`;
    return formatDigitsByLanguage(formatted, lang);
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">{t.recordsTitle}</h1>
          <p className="text-sm text-slate-500 mt-1">{t.recordsSubtitle}</p>
        </div>
        
        {/* Date Filter Dropdown */}
        {availableMonths.length > 0 && (
          <div className="shrink-0 w-full sm:w-auto">
            <label className="sr-only">{t.filterByMonth}</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none" />
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full sm:w-48 appearance-none bg-white border border-slate-200 text-slate-700 text-sm font-medium rounded-xl pl-10 pr-10 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer hover:bg-slate-50"
              >
                <option value="all">{t.allMonths}</option>
                {availableMonths.map(m => (
                  <option key={m} value={m}>{formatMonthLabel(m)}</option>
                ))}
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                <svg className="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
          {error}
        </div>
      )}

      {loading && records.length === 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-32 rounded-2xl bg-slate-50 border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="py-20 text-center bg-white/50 backdrop-blur-sm rounded-3xl border border-slate-200/60 shadow-sm">
          <Activity className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500 font-medium">{t.noRecords}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredRecords.map((rec) => (
            <div
              key={rec.id}
              className="group relative bg-white/70 backdrop-blur-md rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:shadow-lg hover:shadow-blue-500/5 hover:border-blue-200 transition-all duration-300 overflow-hidden"
            >
              {/* Subtle background gradient on hover */}
              <div className="absolute inset-0 bg-gradient-to-br from-blue-50/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 -z-10" />
              
              <div className="flex items-start justify-between gap-4">
                <div className="flex gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                    <Stethoscope className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <h4 className="text-base font-extrabold text-slate-900 leading-tight">
                      {lang === 'en' ? rec.doctorNameEn : (rec.doctorNameBn || rec.doctorNameEn)}
                    </h4>
                    <p className="text-xs text-blue-600 font-semibold mt-0.5">
                      {t.specialties[rec.specialty as keyof typeof t.specialties] || rec.specialty}
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mt-2">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-bold ${rec.isPrimary ? 'bg-indigo-50 text-indigo-600 border border-indigo-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'}`}>
                      {rec.isPrimary ? <User className="h-3 w-3" /> : <Users className="h-3 w-3" />}
                      <span>{t.patient}: {rec.patientName}</span>
                    </div>
                  </div>
                  <div className="flex items-center space-x-1.5 text-xs text-slate-500 font-medium">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{formatTime(rec.created_at)}</span>
                  </div>
                </div>
                
                <Link
                  href={`/portal/prescription/${rec.id}`}
                  className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-blue-600 text-white text-sm font-bold rounded-xl transition-all shadow-sm hover:shadow-md hover:shadow-blue-500/20 active:scale-95"
                >
                  <Printer className="h-4 w-4" />
                  {t.viewPrescription}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
