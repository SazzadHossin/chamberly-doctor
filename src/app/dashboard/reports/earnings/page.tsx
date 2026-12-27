'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  TrendingUp, 
  Banknote, 
  CreditCard, 
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { useAssistantDoctor } from '@/context/AssistantDoctorContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';

export default function EarningsReportPage() {
  const router = useRouter();
  const { lang } = useLang();
  const { selectedDoctorId } = useAssistantDoctor();
  
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(1); // First day of current month
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });
  
  const [dateTo, setDateTo] = useState(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });

  const fetchEarnings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.set('from', dateFrom);
      if (dateTo) params.set('to', dateTo);
      if (selectedDoctorId) params.set('doctorId', selectedDoctorId);
      
      const res = await fetch(`/api/dashboard/reports/earnings?${params}`);
      if (!res.ok) {
        if (res.status === 403) {
          router.replace('/dashboard');
          return;
        }
        const json = await res.json();
        throw new Error(json.error || 'Failed to load report');
      }
      
      const json = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, selectedDoctorId, router]);

  useEffect(() => {
    fetchEarnings();
  }, [fetchEarnings]);

  const formatCurrency = (amt: number) => {
    const formattedNum = (Number(amt) || 0).toLocaleString('en-US');
    return `৳${formatDigitsByLanguage(formattedNum, lang)}`;
  };

  const getMethodBadge = (method: string) => {
    const key = (method || '').toLowerCase();
    if (key === 'cash') return lang === 'en' ? 'CASH' : 'ক্যাশ';
    if (key === 'card') return lang === 'en' ? 'CARD' : 'কার্ড';
    if (key === 'bkash') return lang === 'en' ? 'BKASH' : 'বিকাশ';
    if (key === 'nagad') return lang === 'en' ? 'NAGAD' : 'নগদ';
    if (key === 'mobile_banking') return lang === 'en' ? 'MOBILE BANKING' : 'মোবাইল ব্যাংকিং';
    return method ? method.toUpperCase() : (lang === 'en' ? 'N/A' : 'অনির্দিষ্ট');
  };

  const maxDaily = data?.chart?.reduce((max: number, item: any) => Math.max(max, item.amount), 0) || 1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-emerald-500" />
            {lang === 'en' ? 'Earnings Report' : 'আর্থিক রিপোর্ট'}
          </h1>
          <p className="text-slate-600 text-sm mt-1">
            {lang === 'en' ? 'Track your daily and monthly revenue.' : 'আপনার দৈনিক এবং মাসিক আয়ের হিসাব দেখুন।'}
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <input 
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <span className="text-slate-500 font-semibold">-</span>
          <input 
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button 
            onClick={fetchEarnings}
            title={lang === 'en' ? 'Refresh' : 'রিফ্রেশ'}
            className="p-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 transition-colors"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-600 rounded-xl flex items-center gap-3">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {loading && !data ? (
        <div className="h-64 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" />
        </div>
      ) : data && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-emerald-500/10 rounded-lg">
                  <Banknote className="h-5 w-5 text-emerald-600" />
                </div>
                <h3 className="text-slate-700 font-medium">
                  {lang === 'en' ? 'Total Earnings' : 'মোট আয়'}
                </h3>
              </div>
              <p className="text-3xl font-bold text-slate-900 mt-4">{formatCurrency(data.summary.total)}</p>
            </div>
            
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-blue-500/10 rounded-lg">
                  <Banknote className="h-5 w-5 text-blue-600" />
                </div>
                <h3 className="text-slate-700 font-medium">
                  {lang === 'en' ? 'Cash Payments' : 'ক্যাশ পেমেন্ট'}
                </h3>
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-4">{formatCurrency(data.summary.breakdown['cash'] || 0)}</p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-purple-500/10 rounded-lg">
                  <CreditCard className="h-5 w-5 text-purple-600" />
                </div>
                <h3 className="text-slate-700 font-medium">
                  {lang === 'en' ? 'Digital Payments' : 'ডিজিটাল পেমেন্ট'}
                </h3>
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-4">
                {formatCurrency(
                  (data.summary.breakdown['bkash'] || 0) + 
                  (data.summary.breakdown['nagad'] || 0) + 
                  (data.summary.breakdown['card'] || 0) + 
                  (data.summary.breakdown['mobile_banking'] || 0)
                )}
              </p>
            </div>
          </div>

          {/* Simple Chart */}
          {data.chart.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h3 className="text-slate-900 font-bold mb-8">
                {lang === 'en' ? 'Daily Trend' : 'দৈনিক আয় ট্রেন্ড'}
              </h3>
              <div className="flex items-end gap-3 h-56 overflow-x-auto pb-2 pt-6">
                {data.chart.map((item: any) => {
                  const heightPercent = Math.max((item.amount / maxDaily) * 100, 4);
                  const dateObj = new Date(item.date);
                  const formattedDateLabel = lang === 'en' 
                    ? dateObj.toLocaleDateString('en-US', { day: 'numeric', month: 'short' })
                    : formatDigitsByLanguage(dateObj.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' }), 'bn');

                  return (
                    <div key={item.date} className="flex flex-col items-center flex-1 min-w-[48px] h-full justify-end group">
                      <div className="opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-y-2 group-hover:-translate-y-1 text-[10px] font-bold text-emerald-700 mb-2 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 shadow-sm whitespace-nowrap z-10">
                        {formatCurrency(item.amount)}
                      </div>
                      <div 
                        className="w-full max-w-[40px] bg-gradient-to-t from-emerald-500/80 to-emerald-400 group-hover:from-emerald-500 group-hover:to-emerald-300 rounded-t-xl transition-all duration-500 ease-out relative"
                        style={{ height: `${heightPercent}%` }}
                      >
                         <div className="absolute top-0 left-0 right-0 h-1.5 bg-white/30 rounded-t-xl"></div>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-3 truncate w-full text-center font-semibold">
                        {formattedDateLabel}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
              <h2 className="text-sm font-bold text-slate-900">
                {lang === 'en' ? 'Recent Transactions' : 'সাম্প্রতিক লেনদেন'}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-700 uppercase tracking-wider bg-slate-50">
                    <th className="px-5 py-3">{lang === 'en' ? 'Date' : 'তারিখ'}</th>
                    <th className="px-5 py-3">{lang === 'en' ? 'Patient / Chamber' : 'রোগী / চেম্বার'}</th>
                    <th className="px-5 py-3">{lang === 'en' ? 'Method' : 'পদ্ধতি'}</th>
                    <th className="px-5 py-3 text-right">{lang === 'en' ? 'Amount' : 'পরিমাণ'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {data.payments.map((p: any) => {
                    const txDate = new Date(p.collected_at || p.created_at);
                    const formattedTxDate = lang === 'en'
                      ? txDate.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                      : formatDigitsByLanguage(txDate.toLocaleString('bn-BD', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }), 'bn');

                    const patientName = p.appointments?.patient_profiles?.full_name || (lang === 'en' ? 'General Consultation' : 'সাধারণ কনসাল্টেশন');
                    const chamberName = p.appointments?.chambers?.name || '';

                    return (
                      <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-5 py-3 text-slate-700 font-medium">
                          {formattedTxDate}
                        </td>
                        <td className="px-5 py-3 text-slate-900 font-medium">
                          <div>{patientName}</div>
                          {chamberName && <div className="text-xs text-slate-500 font-normal">{chamberName}</div>}
                        </td>
                        <td className="px-5 py-3">
                          <span className="px-2.5 py-1 bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg uppercase">
                            {getMethodBadge(p.payment_method)}
                          </span>
                        </td>
                        <td className="px-5 py-3 font-semibold text-slate-900 text-right">
                          {formatCurrency(Number(p.net_amount || p.consultation_fee || 0))}
                        </td>
                      </tr>
                    );
                  })}
                  {data.payments.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                        {lang === 'en' ? 'No transactions found in this period.' : 'এই সময়ে কোন লেনদেন পাওয়া যায়নি।'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

