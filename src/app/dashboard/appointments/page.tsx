'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Calendar,
  Clock,
  Filter,
  RefreshCw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Search,
  Building2,
  FileText,
  Printer,
  Download,
  Banknote,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslation } from '@/context/LanguageContext';
import { resolvePatientName, formatDigitsByLanguage } from '@/lib/name-helper';
import { useAssistantDoctor } from '@/context/AssistantDoctorContext';

interface Appointment {
  id: string;
  patientId: string;
  patientNameEn: string | null;
  patientNameBn: string | null;
  chamberName: string;
  chamberId: string;
  slotTime: string;
  status: string;
  appointmentType: string;
  tokenNumber: number | null;
  tokenStatus: string | null;
  billingId: string | null;
  billingTotal: number;
  billingStatus: string;
  hasPrescription: boolean;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export default function AppointmentsPage() {
  const router = useRouter();
  const { lang, t: globalT } = useTranslation();
  const t = (key: string) => globalT('appointments.' + key);
  const { selectedDoctorId } = useAssistantDoctor();

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Date helper functions
  const getTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const getTomorrowStr = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const [dateMode, setDateMode] = useState<'today' | 'tomorrow' | 'all' | 'custom'>('today');
  const [dateFrom, setDateFrom] = useState(getTodayStr());
  const [dateTo, setDateTo] = useState(getTodayStr());
  const [statusFilter, setStatusFilter] = useState('active'); // Default to active (excludes cancelled)
  const [page, setPage] = useState(1);

  // Collect Fee Modal State
  const [payingAppt, setPayingAppt] = useState<Appointment | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDiscount, setPayDiscount] = useState('0');
  const [payMethod, setPayMethod] = useState('cash');
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchAppointments = useCallback(async (isManualRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (dateFrom) params.set('from', dateFrom);
      if (dateTo) params.set('to', dateTo);
      if (selectedDoctorId) params.set('doctorId', selectedDoctorId);
      params.append('_t', Date.now().toString());

      const res = await fetch(`/api/dashboard/appointments?${params}`, { cache: 'no-store' });
      if (!res.ok) {
        if (res.status === 403) {
          router.replace('/dashboard');
          return;
        }
        throw new Error(lang === 'bn' ? 'অ্যাপয়েন্টমেন্ট লোড করতে ব্যর্থ হয়েছে' : 'Failed to load appointments');
      }
      const data = await res.json();
      setAppointments(data.appointments || []);
      setPagination(data.pagination || { total: 0, page: 1, limit: 20, totalPages: 1 });

      if (isManualRefresh) {
        showToast(lang === 'bn' ? 'অ্যাপয়েন্টমেন্ট রিয়েল-টাইমে রিলোড হয়েছে' : 'Appointments refreshed in real-time');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error loading appointments');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, dateFrom, dateTo, selectedDoctorId, lang, router]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  // Quick Date Mode Handlers
  const handleSetToday = () => {
    const today = getTodayStr();
    setDateMode('today');
    setDateFrom(today);
    setDateTo(today);
    setPage(1);
  };

  const handleSetTomorrow = () => {
    const tomorrow = getTomorrowStr();
    setDateMode('tomorrow');
    setDateFrom(tomorrow);
    setDateTo(tomorrow);
    setPage(1);
  };

  const handleSetAllDates = () => {
    setDateMode('all');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  /**
   * Parse slot time safely without timezone date-shifting (avoids Sep 25 becoming Sep 24)
   */
  function formatDateTime(isoStr: string) {
    if (!isoStr) return '—';
    try {
      const parts = isoStr.split('T');
      const datePart = parts[0]; // e.g. "2026-09-25"
      const timePart = parts[1] ? parts[1].replace('Z', '') : '09:00:00';

      const [year, month, day] = datePart.split('-').map(Number);
      const dateObj = new Date(year, month - 1, day); // Pure local date constructor

      const dateStr = dateObj.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        month: 'short',
        day: 'numeric',
      });

      const [hStr, mStr] = timePart.split(':');
      let hours = parseInt(hStr, 10);
      const minutes = mStr || '00';
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
      const timeFormatted = `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;

      return dateStr + ' ' + formatDigitsByLanguage(timeFormatted, lang);
    } catch {
      return isoStr;
    }
  }

  // Record Payment Handler
  const handleOpenCollectModal = (app: Appointment) => {
    setPayingAppt(app);
    setPayAmount(String(app.billingTotal || 0));
    setPayDiscount('0');
    setPayMethod('cash');
    setPayError(null);
  };

  const handleRecordPaymentSubmit = async () => {
    if (!payingAppt) return;
    const amount = parseFloat(payAmount);
    if (isNaN(amount) || amount < 0) {
      setPayError(lang === 'bn' ? 'সঠিক টাকার পরিমাণ লিখুন' : 'Please enter a valid amount');
      return;
    }

    setPayLoading(true);
    setPayError(null);

    try {
      const res = await fetch('/api/dashboard/billing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appointmentId: payingAppt.id,
          chamberId: payingAppt.chamberId,
          consultationFee: payingAppt.billingTotal,
          discount: parseFloat(payDiscount) || 0,
          amount: amount,
          paymentMethod: payMethod,
        }),
      });

      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || (lang === 'bn' ? 'পেমেন্ট এনট্রি নিতে সমস্যা হয়েছে' : 'Failed to record payment'));
      }

      setPayingAppt(null);
      showToast(lang === 'bn' ? 'ফি সফলতা সহ সংগ্রহ করা হয়েছে!' : 'Fee collected successfully!');
      fetchAppointments();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Error recording payment');
    } finally {
      setPayLoading(false);
    }
  };

  // PDF Export Handler
  const handleExportPDF = () => {
    if (appointments.length === 0) {
      alert(lang === 'bn' ? 'কোনো অ্যাপয়েন্টমেন্ট পাওয়া যায়নি' : 'No appointments available to export');
      return;
    }

    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) {
      alert('Pop-up blocker is active. Please allow pop-ups to print or export PDF.');
      return;
    }

    const titleDate = dateFrom === dateTo && dateFrom ? dateFrom : `${dateFrom || 'Start'} to ${dateTo || 'End'}`;

    printWindow.document.write(`
      <html>
        <head>
          <title>Appointments Report - ${titleDate}</title>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              color: #0f172a;
              margin: 30px;
              line-height: 1.4;
            }
            .header {
              border-bottom: 2px solid #2563eb;
              padding-bottom: 15px;
              margin-bottom: 20px;
              display: flex;
              justify-content: space-between;
              align-items: center;
            }
            .brand {
              font-size: 22px;
              font-weight: 800;
              color: #2563eb;
            }
            .subtitle {
              font-size: 12px;
              color: #64748b;
              margin-top: 4px;
            }
            .meta-box {
              background: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 8px;
              padding: 12px 16px;
              margin-bottom: 20px;
              display: flex;
              gap: 30px;
              font-size: 12px;
            }
            .meta-item strong {
              color: #1e293b;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 10px;
              font-size: 12px;
            }
            th {
              background-color: #f1f5f9;
              color: #334155;
              text-align: left;
              padding: 10px;
              font-size: 11px;
              text-transform: uppercase;
              border-bottom: 2px solid #cbd5e1;
            }
            td {
              padding: 10px;
              border-bottom: 1px solid #e2e8f0;
            }
            .badge {
              display: inline-block;
              padding: 3px 8px;
              border-radius: 12px;
              font-size: 10px;
              font-weight: bold;
              text-transform: uppercase;
            }
            .badge-scheduled { background: #eff6ff; color: #1d4ed8; }
            .badge-completed { background: #ecfdf5; color: #047857; }
            .badge-cancelled { background: #fef2f2; color: #b91c1c; }
            .footer {
              margin-top: 40px;
              padding-top: 15px;
              border-top: 1px solid #e2e8f0;
              text-align: center;
              font-size: 11px;
              color: #94a3b8;
            }
            @media print {
              body { margin: 15px; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="brand">Chamberly Doctor</div>
              <div class="subtitle">Official Patient Appointments Summary</div>
            </div>
            <div style="text-align: right; font-size: 12px; color: #475569;">
              <div><strong>Generated Date:</strong> ${new Date().toLocaleDateString('en-US', { dateStyle: 'medium' })}</div>
              <div><strong>Filter Period:</strong> ${titleDate}</div>
            </div>
          </div>

          <div class="meta-box">
            <div class="meta-item"><strong>Total Appointments:</strong> ${appointments.length}</div>
            <div class="meta-item"><strong>Status Scope:</strong> ${statusFilter.toUpperCase()}</div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 50px;">Token</th>
                <th>Patient Name</th>
                <th>Chamber</th>
                <th>Time</th>
                <th>Type</th>
                <th>Status</th>
                <th style="text-align: right;">Fee (৳)</th>
              </tr>
            </thead>
            <tbody>
              ${appointments.map((a, idx) => `
                <tr>
                  <td><strong>#${statusFilter === 'active' ? idx + 1 : (a.tokenNumber || idx + 1)}</strong></td>
                  <td><strong>${resolvePatientName(a.patientNameEn, a.patientNameBn, 'en')}</strong></td>
                  <td>${a.chamberName || '—'}</td>
                  <td>${formatDateTime(a.slotTime)}</td>
                  <td>${a.appointmentType === 'follow_up' ? 'Follow Up' : 'First Visit'}</td>
                  <td><span class="badge badge-${a.status}">${a.status}</span></td>
                  <td style="text-align: right;"><strong>৳${a.billingTotal}</strong> (${a.billingStatus.toUpperCase()})</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="footer">
            Generated by Chamberly Doctor Practice Management Platform — www.chamberly.doctor
          </div>

          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const statusColors: Record<string, string> = {
    scheduled: 'bg-blue-50 text-blue-700 border-blue-200',
    completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    cancelled: 'bg-red-50 text-red-700 border-red-200',
    no_show: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const statusMap: Record<string, string> = {
    active: lang === 'bn' ? 'চলতি সিরিয়াল' : 'Active Queue',
    all: lang === 'bn' ? 'সকল স্ট্যাটাস' : 'All Statuses',
    scheduled: lang === 'bn' ? 'সিরিয়াল নেওয়া' : 'Scheduled',
    completed: lang === 'bn' ? 'সম্পন্ন' : 'Completed',
    cancelled: lang === 'bn' ? 'বাতিল' : 'Cancelled',
    no_show: lang === 'bn' ? 'অনুপস্থিত' : 'No Show',
  };

  const typeMap: Record<string, string> = {
    first_visit: lang === 'bn' ? 'প্রথম সাক্ষাৎকার' : 'First Visit',
    follow_up: lang === 'bn' ? 'ফলো-আপ ভিজিট' : 'Follow Up',
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-4 right-4 z-[100] flex items-center gap-2 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-2xl animate-fade-in">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Collect Payment Modal */}
      {payingAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden animate-scale-up">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Banknote className="h-4 w-4 text-emerald-600" />
                {lang === 'bn' ? 'ফি কালেকশন এন্ট্রি' : 'Collect Consultation Fee'}
              </h3>
              <button onClick={() => setPayingAppt(null)} className="p-1 text-slate-600 hover:text-slate-900 rounded-lg">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl space-y-1 text-xs">
                <p className="text-slate-700">
                  {lang === 'bn' ? 'পেশেন্ট:' : 'Patient:'}{' '}
                  <span className="text-slate-900 font-bold">{resolvePatientName(payingAppt.patientNameEn, payingAppt.patientNameBn, lang)}</span>
                </p>
                <p className="text-slate-700">
                  {lang === 'bn' ? 'ভিজিট টাইপ:' : 'Visit Type:'}{' '}
                  <span className="text-slate-900 font-semibold">{typeMap[payingAppt.appointmentType] || payingAppt.appointmentType}</span>
                </p>
                <p className="text-slate-700">
                  {lang === 'bn' ? 'ডাটাবেজ ফি:' : 'Database Fee:'}{' '}
                  <span className="text-emerald-700 font-bold">৳{formatDigitsByLanguage(payingAppt.billingTotal, lang)}</span>
                </p>
              </div>

              {payError && (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-3">{payError}</p>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1">
                  {lang === 'bn' ? 'ডিসকাউন্ট (৳)' : 'Discount (৳)'}
                </label>
                <input
                  type="number"
                  min="0"
                  max={payingAppt.billingTotal}
                  value={payDiscount}
                  onChange={(e) => {
                    setPayDiscount(e.target.value);
                    const disc = parseFloat(e.target.value) || 0;
                    const net = Math.max(0, payingAppt.billingTotal - disc);
                    setPayAmount(String(net));
                  }}
                  placeholder="0"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1">
                  {lang === 'bn' ? 'সংগৃহীত টাকা (৳)' : 'Collected Amount (৳)'}
                </label>
                <input
                  type="number"
                  min="0"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold text-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1">
                  {lang === 'bn' ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="cash">{lang === 'bn' ? 'নগদ ক্যাশ (Cash)' : 'Cash'}</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="card">Card / POS</option>
                </select>
              </div>
            </div>

            <div className="flex gap-3 px-5 pb-5">
              <button
                onClick={() => setPayingAppt(null)}
                disabled={payLoading}
                className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl disabled:opacity-50 transition-colors"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                onClick={handleRecordPaymentSubmit}
                disabled={payLoading || !payAmount}
                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-600/50 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/20 transition-all"
              >
                {payLoading ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{lang === 'bn' ? 'জমা নিশ্চিত করুন' : 'Confirm Collection'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
            <Calendar className="h-5 w-5 text-blue-600" />
            {t('title')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-1">{t('subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchAppointments(true)}
            disabled={loading}
            className="w-fit flex items-center space-x-2 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 hover:text-slate-900 px-3.5 py-2 rounded-xl border border-slate-200 transition-colors text-xs font-semibold shadow-sm"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-blue-600 ${loading ? 'animate-spin' : ''}`} />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
          <button
            onClick={handleExportPDF}
            className="w-fit flex items-center space-x-2 bg-blue-600 hover:bg-blue-500 text-white px-3.5 py-2 rounded-xl transition-all text-xs font-semibold shadow-lg shadow-blue-500/20"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'Export PDF' : 'Export PDF'}</span>
          </button>
        </div>
      </div>

      {/* Date & Status Filters Bar */}
      <div className="glass-card rounded-2xl border border-slate-200 p-4 space-y-3">
        {/* Quick Date Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider mr-1">
              {lang === 'bn' ? 'তারিখ ফিল্টার:' : 'Date Filter:'}
            </span>
            <button
              onClick={handleSetToday}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                dateMode === 'today'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              📅 {lang === 'bn' ? 'Today' : 'Today'}
            </button>
            <button
              onClick={handleSetTomorrow}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                dateMode === 'tomorrow'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              🌅 {lang === 'bn' ? 'Tomorrow' : 'Tomorrow'}
            </button>
            <button
              onClick={handleSetAllDates}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                dateMode === 'all'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              🌐 {lang === 'bn' ? 'All Dates' : 'All Dates'}
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <Calendar className="h-3.5 w-3.5 text-blue-600" />
            <span>
              {dateFrom === dateTo && dateFrom
                ? (dateFrom === getTodayStr() ? (lang === 'bn' ? 'Showing Today' : 'Showing Today') : dateFrom)
                : `${dateFrom || 'All'} - ${dateTo || 'All'}`}
            </span>
          </div>
        </div>

        {/* Status Dropdown & Custom Date Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
              <Filter className="h-3 w-3" />
              {t('filterStatus')}
            </label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            >
              <option value="active">{lang === 'bn' ? 'Active Queue' : 'Active Queue'}</option>
              <option value="all">{lang === 'bn' ? 'All Statuses' : 'All Statuses'}</option>
              <option value="scheduled">{lang === 'bn' ? 'Scheduled' : 'Scheduled'}</option>
              <option value="completed">{lang === 'bn' ? 'Completed' : 'Completed'}</option>
              <option value="cancelled">{lang === 'bn' ? 'Cancelled' : 'Cancelled'}</option>
              <option value="no_show">{lang === 'bn' ? 'No Show' : 'No Show'}</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">{t('dateFrom')}</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setDateMode('custom');
                setPage(1);
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">{t('dateTo')}</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setDateMode('custom');
                setPage(1);
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Table & Responsive Cards */}
      <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        {/* Header summary */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h2 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
            <span>{t('title')}</span>
            <span className="text-[10px] text-slate-700 font-normal">
              ({statusMap[statusFilter] || statusFilter})
            </span>
          </h2>
          <span className="text-[10px] bg-blue-100 text-blue-700 font-extrabold px-2.5 py-1 rounded-full">
            {formatDigitsByLanguage(pagination.total, lang)} {lang === 'bn' ? 'Patients' : 'Patients'}
          </span>
        </div>

        {loading && appointments.length === 0 ? (
          <div className="space-y-px p-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-14 bg-slate-100 animate-pulse rounded-xl mb-2" />
            ))}
          </div>
        ) : appointments.length === 0 ? (
          <div className="py-16 text-center">
            <Search className="h-8 w-8 text-slate-400 mx-auto mb-2" />
            <p className="text-xs sm:text-sm text-slate-700 font-medium">
              {lang === 'bn' ? 'কোনো অ্যাপয়েন্টমেন্ট পাওয়া যায়নি' : t('noAppts')}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table View (sm and larger) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-700 uppercase tracking-wider bg-slate-50">
                    <th className="px-4 py-3 w-16">{t('token')}</th>
                    <th className="px-4 py-3">{t('patient')}</th>
                    <th className="px-4 py-3">{t('chamber')}</th>
                    <th className="px-4 py-3 w-36">{t('time')}</th>
                    <th className="px-4 py-3 w-28">{t('type')}</th>
                    <th className="px-4 py-3 w-28">{t('status')}</th>
                    <th className="px-4 py-3 w-36">{t('billing')}</th>
                    <th className="px-4 py-3 text-right">{lang === 'en' ? 'Actions' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-xs">
                  {appointments.map((app, index) => {
                    // Display token: In active queue view, re-sequence to 1, 2, 3...
                    const displayTokenNumber = statusFilter === 'active' 
                      ? index + 1 
                      : (app.tokenNumber ?? index + 1);

                    return (
                      <tr key={app.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-blue-50 text-blue-700 font-extrabold text-xs border border-blue-200">
                            #{formatDigitsByLanguage(displayTokenNumber, lang)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-bold text-slate-900">
                          {resolvePatientName(app.patientNameEn, app.patientNameBn, lang)}
                        </td>
                        <td className="px-4 py-3.5 text-slate-700 font-medium">
                          <div className="flex items-center gap-1">
                            <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                            <span>{app.chamberName || '—'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-slate-900">
                          <span className="flex items-center gap-1 font-medium">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            {formatDateTime(app.slotTime)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">{typeMap[app.appointmentType] || app.appointmentType}</td>
                        <td className="px-4 py-3.5">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusColors[app.status] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                            {statusMap[app.status] || app.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-slate-900">
                              ৳{formatDigitsByLanguage(app.billingTotal, lang)}
                            </span>
                            {app.billingStatus === 'paid' ? (
                              <span className="text-[9px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold px-1.5 py-0.5 rounded-full">
                                {lang === 'bn' ? 'Paid' : 'Paid'}
                              </span>
                            ) : (
                              <div className="flex items-center gap-1">
                                <span className="text-[9px] bg-amber-50 text-amber-700 border border-amber-200 font-bold px-1.5 py-0.5 rounded-full">
                                  {lang === 'bn' ? 'Pending' : 'Pending'}
                                </span>
                                {app.status !== 'cancelled' && (
                                  <button
                                    onClick={() => handleOpenCollectModal(app)}
                                    className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[9px] font-bold rounded-md shadow-xs transition-colors flex items-center gap-1"
                                  >
                                    <Banknote className="h-2.5 w-2.5" />
                                    <span>{lang === 'bn' ? 'Collect' : 'Collect'}</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                            {!app.hasPrescription ? (
                              <>
                                <a
                                  href={`/dashboard/prescriptions/${app.id}`}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] rounded-xl transition-all shadow-xs"
                                >
                                  <FileText className="h-3.5 w-3.5" />
                                  <span>{lang === 'bn' ? 'Prescription' : 'Prescription'}</span>
                                </a>
                                <a
                                  href={`/dashboard/prescriptions/print-blank?appointmentId=${app.id}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] rounded-xl border border-slate-300 transition-colors"
                                  title={lang === 'bn' ? 'Blank Prescription Pad' : 'Blank Prescription Pad'}
                                >
                                  <Printer className="h-3.5 w-3.5" />
                                  <span>{lang === 'bn' ? 'Blank Pad' : 'Blank Pad'}</span>
                                </a>
                              </>
                            ) : (
                              <>
                                <a
                                  href={`/dashboard/prescriptions/${app.id}`}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] rounded-xl transition-colors border border-emerald-200"
                                >
                                  <FileText className="h-3.5 w-3.5" />
                                  <span>{lang === 'bn' ? 'Edit Rx' : 'Edit Rx'}</span>
                                </a>
                                <a
                                  href={`/dashboard/prescriptions/${app.id}/print`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold text-[11px] rounded-xl transition-colors border border-amber-200"
                                >
                                  <Printer className="h-3.5 w-3.5" />
                                  <span>{lang === 'bn' ? 'Print' : 'Print'}</span>
                                </a>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View (< sm screens) */}
            <div className="sm:hidden divide-y divide-[#E2E8F0]">
              {appointments.map((app, index) => {
                const displayTokenNumber = statusFilter === 'active' 
                  ? index + 1 
                  : (app.tokenNumber ?? index + 1);

                return (
                  <div key={app.id} className="p-4 space-y-3 hover:bg-slate-50 transition-colors">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 font-extrabold text-xs flex items-center justify-center border border-blue-200">
                          #{formatDigitsByLanguage(displayTokenNumber, lang)}
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {resolvePatientName(app.patientNameEn, app.patientNameBn, lang)}
                          </h3>
                          <p className="text-[10px] text-slate-500 font-medium">
                            {app.chamberName} • {formatDateTime(app.slotTime)}
                          </p>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${statusColors[app.status] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                        {statusMap[app.status] || app.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
                      <span className="text-[11px] text-slate-600 font-medium">
                        {typeMap[app.appointmentType] || app.appointmentType}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-slate-900">
                          ৳{formatDigitsByLanguage(app.billingTotal, lang)}
                        </span>
                        {app.billingStatus === 'paid' ? (
                          <span className="text-[9px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold px-1.5 py-0.5 rounded-full">
                            {lang === 'bn' ? 'Paid' : 'Paid'}
                          </span>
                        ) : (
                          <div className="flex items-center gap-1">
                            <span className="text-[9px] bg-amber-50 text-amber-700 border border-amber-200 font-bold px-1.5 py-0.5 rounded-full">
                              {lang === 'bn' ? 'Pending' : 'Pending'}
                            </span>
                            {app.status !== 'cancelled' && (
                              <button
                                onClick={() => handleOpenCollectModal(app)}
                                className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[9px] font-bold rounded-md shadow-xs"
                              >
                                {lang === 'bn' ? 'Collect' : 'Collect'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      {!app.hasPrescription ? (
                        <>
                          <a
                            href={`/dashboard/prescriptions/${app.id}`}
                            className="flex-1 text-center py-2 bg-blue-600 text-white font-bold text-xs rounded-xl shadow-xs"
                          >
                            {lang === 'bn' ? 'Prescription' : 'Prescription'}
                          </a>
                          <a
                            href={`/dashboard/prescriptions/print-blank?appointmentId=${app.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3.5 py-2 bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-300"
                          >
                            {lang === 'bn' ? 'Blank Pad' : 'Blank Pad'}
                          </a>
                        </>
                      ) : (
                        <>
                          <a
                            href={`/dashboard/prescriptions/${app.id}`}
                            className="flex-1 text-center py-2 bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-xs rounded-xl"
                          >
                            {lang === 'bn' ? 'Edit Rx' : 'Edit Rx'}
                          </a>
                          <a
                            href={`/dashboard/prescriptions/${app.id}/print`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3.5 py-2 bg-amber-50 border border-amber-200 text-amber-700 font-bold text-xs rounded-xl"
                          >
                            {lang === 'bn' ? 'Print' : 'Print'}
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-between bg-slate-50">
            <span className="text-xs text-slate-700 font-medium">
              {t('page')} {formatDigitsByLanguage(pagination.page, lang)} {t('of')} {formatDigitsByLanguage(pagination.totalPages, lang)}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.page <= 1 || loading}
                className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 disabled:opacity-40 text-slate-900 text-xs font-semibold rounded-xl transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                {t('prev')}
              </button>
              <button
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                disabled={pagination.page >= pagination.totalPages || loading}
                className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 disabled:opacity-40 text-slate-900 text-xs font-semibold rounded-xl transition-colors"
              >
                {t('next')}
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
