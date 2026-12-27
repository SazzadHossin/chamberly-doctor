'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Receipt,
  RefreshCw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Filter,
  TrendingUp,
  Clock,
  Banknote,
  X,
  CheckCircle2,
  Printer,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslation } from '@/context/LanguageContext';
import { useAssistantDoctor } from '@/context/AssistantDoctorContext';
import { formatDigitsByLanguage, resolvePatientName } from '@/lib/name-helper';


interface BillingRecord {
  id: string;
  patientNameEn: string | null;
  patientNameBn: string | null;
  chamberName: string | null;
  tokenNumber: number | null;
  slotTime: string;
  fee: number;
  discount: number;
  total: number;
  paymentStatus: string;
  invoiceSerial: number | null;
  invoiceIssuedAt: string | null;
  createdAt: string;
}

interface Summary {
  totalRevenue: number;
  totalFees: number;
  totalDiscounts: number;
  paid: number;
  pending: number;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export default function BillingPage() {
  const router = useRouter();
  const { lang, t: globalT } = useTranslation();
  const t = (key: string) => globalT('billing.' + key);
  const { selectedDoctorId } = useAssistantDoctor();

  const [billings, setBillings] = useState<BillingRecord[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 25, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [canCollect, setCanCollect] = useState(false);

  const [paymentFilter, setPaymentFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split('T')[0];
  });
  const [dateTo, setDateTo] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    d.setDate(0);
    return d.toISOString().split('T')[0];
  });
  const [page, setPage] = useState(1);

  // Payment recording state
  const [payingBilling, setPayingBilling] = useState<BillingRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDiscount, setPayDiscount] = useState('0');
  const [payMethod, setPayMethod] = useState('cash');
  const [payNote, setPayNote] = useState('');
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [invoicePrefix, setInvoicePrefix] = useState('INV');

  useEffect(() => {
    fetch('/api/dashboard/settings/tenant')
      .then((res) => res.json())
      .then((data) => {
        if (data.settings?.invoice_prefix) {
          setInvoicePrefix(data.settings.invoice_prefix);
        }
      })
      .catch(() => {});
  }, []);

  function handlePrintInvoice(b: BillingRecord) {
    const printWindow = window.open('', '_blank', 'width=800,height=600');
    if (!printWindow) {
      alert('Pop-up blocker is active. Please enable pop-ups to print receipts.');
      return;
    }

    const isPaid = b.paymentStatus === 'paid';
    const docTitle = isPaid ? 'Official Receipt' : 'Provisional Bill';
    const invoiceNum = b.invoiceSerial && b.invoiceIssuedAt
      ? `${invoicePrefix}-${new Date(b.invoiceIssuedAt).getFullYear()}-${String(b.invoiceSerial).padStart(6, '0')}`
      : 'PENDING / PROVISIONAL';

    printWindow.document.write(`
      <html>
        <head>
          <title>${docTitle} - ${invoiceNum}</title>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              color: #1e293b;
              margin: 40px;
              line-height: 1.5;
            }
            .receipt-container {
              max-width: 600px;
              margin: 0 auto;
              border: 1px solid #e2e8f0;
              padding: 30px;
              border-radius: 12px;
              box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
            }
            .header {
              text-align: center;
              border-bottom: 2px dashed #cbd5e1;
              padding-bottom: 20px;
              margin-bottom: 20px;
            }
            .logo {
              font-size: 20px;
              font-weight: 800;
              color: #3b82f6;
              letter-spacing: -0.5px;
            }
            .title {
              font-size: 14px;
              color: #64748b;
              margin-top: 5px;
              font-weight: 600;
              text-transform: uppercase;
            }
            .info-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 15px;
              margin-bottom: 25px;
              font-size: 13px;
            }
            .info-label {
              color: #64748b;
              font-weight: 600;
            }
            .info-value {
              color: #0f172a;
              font-weight: 700;
            }
            .table-container {
              margin-bottom: 25px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
            }
            th {
              border-bottom: 2px solid #e2e8f0;
              padding: 10px 0;
              font-size: 11px;
              text-transform: uppercase;
              color: #64748b;
              text-align: left;
            }
            td {
              padding: 12px 0;
              border-bottom: 1px solid #f1f5f9;
              font-size: 13px;
            }
            .text-right {
              text-align: right;
            }
            .summary-section {
              background-color: #f8fafc;
              padding: 20px;
              border-radius: 8px;
              margin-bottom: 25px;
            }
            .summary-row {
              display: flex;
              justify-content: space-between;
              font-size: 13px;
              margin-bottom: 8px;
            }
            .summary-row:last-child {
              margin-bottom: 0;
            }
            .grand-total {
              border-top: 1px solid #e2e8f0;
              padding-top: 10px;
              margin-top: 10px;
              font-size: 16px;
              font-weight: 800;
              color: #0f172a;
            }
            .status-badge {
              background-color: #dbeafe;
              color: #1e40af;
              padding: 3px 8px;
              border-radius: 4px;
              font-size: 11px;
              font-weight: 700;
              text-transform: uppercase;
            }
            .signature-area {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 40px;
              margin-top: 40px;
              padding-top: 20px;
              text-align: center;
              font-size: 12px;
              color: #64748b;
            }
            .sig-line {
              border-top: 1px solid #cbd5e1;
              padding-top: 5px;
            }
            .footer {
              text-align: center;
              font-size: 11px;
              color: #94a3b8;
              margin-top: 35px;
              border-top: 1px solid #e2e8f0;
              padding-top: 15px;
            }
            @media print {
              body {
                margin: 0;
              }
              .receipt-container {
                border: none;
                box-shadow: none;
                padding: 0;
              }
            }
          </style>
        </head>
        <body>
          <div class="receipt-container">
            <div class="header">
              <div class="logo">Chamberly Doctor</div>
              <div class="title">${docTitle}</div>
            </div>

            <div class="info-grid">
              <div>
                <span class="info-label">Invoice Number:</span><br/>
                <span class="info-value">${invoiceNum}</span>
              </div>
              <div>
                <span class="info-label">Patient Name:</span><br/>
                <span class="info-value">${resolvePatientName(b.patientNameEn, b.patientNameBn, lang)}</span>
              </div>
              <div>
                <span class="info-label">Chamber Location:</span><br/>
                <span class="info-value">${b.chamberName || 'Main Chamber'}</span>
              </div>
              <div>
                <span class="info-label">Visit Date/Time:</span><br/>
                <span class="info-value">${formatDateTime(b.slotTime)}</span>
              </div>
              <div>
                <span class="info-label">Payment Method:</span><br/>
                <span class="info-value">Cash</span>
              </div>
            </div>

            <div class="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Description</th>
                    <th class="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Doctor Consultation Fee</td>
                    <td class="text-right">৳${formatDigitsByLanguage(b.fee, lang)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="summary-section">
              <div class="summary-row">
                <span>Subtotal:</span>
                <span>৳${formatDigitsByLanguage(b.fee, lang)}</span>
              </div>
              <div class="summary-row">
                <span>Discount:</span>
                <span>-৳${formatDigitsByLanguage(b.discount, lang)}</span>
              </div>
              <div class="summary-row">
                <span>Payment Status:</span>
                <span><span class="status-badge">${statusMap[b.paymentStatus.toLowerCase()] || b.paymentStatus}</span></span>
              </div>
              <div class="summary-row grand-total">
                <span>Total Charge:</span>
                <span>৳${formatDigitsByLanguage(b.total, lang)}</span>
              </div>
            </div>

            <div class="signature-area">
              <div class="sig-line">Patient Signature</div>
              <div class="sig-line">Authorized Signature</div>
            </div>

            <div class="footer">
              Thank you for choosing Chamberly Doctor. Wish you good health!
            </div>
          </div>
          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  }

  const fetchBilling = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '25' });
      if (paymentFilter !== 'all') params.set('payment_status', paymentFilter);
      if (dateFrom) params.set('from', dateFrom);
      if (dateTo) params.set('to', dateTo);
      if (selectedDoctorId) params.set('doctorId', selectedDoctorId);

      const res = await fetch(`/api/dashboard/billing?${params}`);
      if (!res.ok) {
        if (res.status === 403) {
          router.replace('/dashboard');
          return;
        }
        const json = await res.json();
        throw new Error(json.error || 'Failed to load billing records');
      }
      const data = await res.json();
      setBillings(data.billings);
      setCanCollect(data.canCollect || false);
      setSummary(data.summary);
      setPagination(data.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [page, paymentFilter, dateFrom, dateTo, selectedDoctorId, router]);

  useEffect(() => {
    fetchBilling();
  }, [fetchBilling, selectedDoctorId]);

  function formatDateTime(isoStr: string) {
    const d = new Date(isoStr);
    const dateStr = d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', { month: 'short', day: 'numeric' });
    const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    return dateStr + ' ' + formatDigitsByLanguage(timeStr, lang);
  }

  const statusColors: Record<string, string> = {
    paid: 'bg-emerald-50 text-emerald-600',
    pending: 'bg-amber-50 text-amber-600',
    partially_paid: 'bg-orange-50 text-orange-600',
    waived: 'bg-slate-100 text-slate-700',
  };

  const statusMap: Record<string, string> = { paid: t('paid'), pending: t('pending'), partially_paid: t('partially_paid'), waived: t('waived') };

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function handleRecordPayment() {
    if (!payingBilling) return;
    const amount = parseFloat(payAmount);
    if (isNaN(amount) || amount < 0) {
      setPayError('Please enter a valid amount.');
      return;
    }
    setPayLoading(true);
    setPayError(null);
    try {
      const res = await fetch(`/api/dashboard/billing/${payingBilling.id}/payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, paymentMethod: payMethod, note: payNote, discount: parseFloat(payDiscount) || 0 }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to record payment');
      }
      setPayingBilling(null);
      setPayAmount('');
      setPayDiscount('0');
      setPayNote('');
      showToast('Payment recorded successfully!');
      await fetchBilling();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Error');
    } finally {
      setPayLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-[100] flex items-center gap-2 bg-emerald-900/90 border border-emerald-700 text-emerald-200 text-xs font-semibold px-4 py-3 rounded-xl shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Record Payment Modal */}
      {payingBilling && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white shadow-sm backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Banknote className="h-4 w-4 text-emerald-600" />
                {t('recordPaymentTitle')}
              </h3>
              <button onClick={() => setPayingBilling(null)} className="p-1 text-slate-600 hover:text-slate-900 rounded-lg">
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="p-5 space-y-4">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl space-y-1.5">
                <p className="text-xs text-slate-700">{t('patientLabel')}: <span className="text-slate-900 font-bold">{resolvePatientName(payingBilling.patientNameEn, payingBilling.patientNameBn, lang)}</span></p>
                <p className="text-xs text-slate-700">{t('consultationFeeLabel')}: <span className="text-slate-900 font-semibold">৳{formatDigitsByLanguage(payingBilling.fee, lang)}</span></p>
                <p className="text-xs text-slate-700">{t('outstandingLabel')}: <span className="text-amber-600 font-bold">৳{formatDigitsByLanguage(Math.max(0, Number(payingBilling.fee) - (Number(payDiscount) || 0)), lang)}</span></p>
              </div>

              {payError && (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-3">{payError}</p>
              )}
              
              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1.5">{t('discountLabel')}</label>
                <input type="number" min="0" max={Number(payingBilling.fee)} value={payDiscount}
                  onChange={(e) => {
                    setPayDiscount(e.target.value);
                    const disc = parseFloat(e.target.value) || 0;
                    const outstanding = Math.max(0, Number(payingBilling.fee) - disc);
                    setPayAmount(String(outstanding));
                  }}
                  placeholder={t('discountPlaceholder')}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-500" />
              </div>
              
              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1.5">{t('collectAmountLabel')}</label>
                <input type="number" min="0" max={Math.max(0, Number(payingBilling.fee) - (Number(payDiscount) || 0))} value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder={`${t('collectMaxPlaceholder')}${formatDigitsByLanguage(Math.max(0, Number(payingBilling.fee) - (Number(payDiscount) || 0)), lang)}`}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-500" />
              </div>
              
              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1.5">{t('paymentMethodLabel')}</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                >
                  <option value="cash">{t('cash')}</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="card">Card / POS</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1.5">{t('noteLabel')}</label>
                <input type="text" value={payNote} onChange={(e) => setPayNote(e.target.value)}
                  placeholder={t('notePlaceholder')}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-blue-500" />
              </div>
            </div>
            
            <div className="flex gap-3 px-5 pb-5">
              <button
                onClick={() => setPayingBilling(null)}
                disabled={payLoading}
                className="flex-1 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 hover:text-slate-900 font-semibold text-xs rounded-xl disabled:opacity-50 transition-colors"
              >
                {t('cancelBtn')}
              </button>
              <button
                onClick={handleRecordPayment}
                disabled={payLoading || !payAmount}
                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-600/50 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/20"
              >
                {payLoading && <RefreshCw className="h-3 w-3 animate-spin" />}
                {payLoading ? t('savingBtn') : t('confirmBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
            <Receipt className="h-5 w-5 text-blue-600" />
            {t('title')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-1">{t('subtitle')}</p>
        </div>
        <button
          onClick={fetchBilling}
          disabled={loading}
          className="w-fit flex items-center space-x-2 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 hover:text-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 transition-colors text-xs font-semibold"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{t('refresh')}</span>
        </button>
      </div>

      {/* Summary Stats */}
      {summary && (
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="glass-card rounded-2xl p-4 sm:p-5 border border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] sm:text-xs font-bold text-slate-700 uppercase tracking-wider">{t('totalRevenue')}</span>
              <div className="p-1.5 bg-purple-50 rounded-xl">
                <TrendingUp className="h-3.5 w-3.5 text-purple-600" />
              </div>
            </div>
            <p className="text-base sm:text-xl font-extrabold text-slate-900">৳{formatDigitsByLanguage(summary.totalRevenue, lang)}</p>
          </div>

          <div className="glass-card rounded-2xl p-4 sm:p-5 border border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] sm:text-xs font-bold text-slate-700 uppercase tracking-wider">{t('totalPaid')}</span>
              <div className="p-1.5 bg-emerald-50 rounded-xl">
                <span className="text-emerald-600 text-xs font-bold">৳</span>
              </div>
            </div>
            <p className="text-base sm:text-xl font-extrabold text-emerald-600">৳{formatDigitsByLanguage(summary.paid, lang)}</p>
          </div>

          <div className="glass-card rounded-2xl p-4 sm:p-5 border border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] sm:text-xs font-bold text-slate-700 uppercase tracking-wider">{t('totalPending')}</span>
              <div className="p-1.5 bg-amber-50 rounded-xl">
                <Clock className="h-3.5 w-3.5 text-amber-600" />
              </div>
            </div>
            <p className="text-base sm:text-xl font-extrabold text-amber-600">৳{formatDigitsByLanguage(summary.pending, lang)}</p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="glass-card rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1 space-y-1">
          <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1">
            <Filter className="h-3 w-3" />
            {t('filterPayment')}
          </label>
          <select
            value={paymentFilter}
            onChange={(e) => { setPaymentFilter(e.target.value); setPage(1); }}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          >
            {['all', 'paid', 'pending', 'partially_paid', 'waived'].map((s) => (
              <option key={s} value={s}>{t(s) || s}</option>
            ))}
          </select>
        </div>

        <div className="flex gap-3 flex-1 sm:flex-none">
          <div className="flex-1 space-y-1">
            <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('dateFrom')}</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>
          <div className="flex-1 space-y-1">
            <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('dateTo')}</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Billing Table */}
      <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h2 className="text-sm font-bold text-slate-900">{t('title')}</h2>
          <span className="text-[10px] bg-slate-200 text-slate-900 font-bold px-2.5 py-1 rounded-full">
            {formatDigitsByLanguage(pagination.total, lang)}
          </span>
        </div>

        {loading && billings.length === 0 ? (
          <div className="space-y-px p-5">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-12 bg-slate-100 animate-pulse rounded-xl mb-2" />
            ))}
          </div>
        ) : billings.length === 0 ? (
          <div className="py-16 text-center">
            <Receipt className="h-8 w-8 text-slate-600 mx-auto mb-2" />
            <p className="text-xs sm:text-sm text-slate-700 font-medium">{t('noRecords')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto overflow-y-hidden">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-700 uppercase tracking-wider bg-slate-50">
                  <th className="px-4 py-3">{t('patient')}</th>
                  <th className="px-4 py-3 w-36">{t('slotTime')}</th>
                  <th className="px-4 py-3 w-24 text-right">{t('fee')}</th>
                  <th className="px-4 py-3 w-24 text-right">{t('discount')}</th>
                  <th className="px-4 py-3 w-24 text-right">{t('total')}</th>
                  <th className="px-4 py-3 w-28">{t('status')}</th>
                  <th className="px-4 py-3 w-32 text-right">{t('action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {billings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span>{resolvePatientName(b.patientNameEn, b.patientNameBn, lang)}</span>
                        {b.invoiceSerial && b.invoiceIssuedAt ? (
                          <span className="text-[9px] bg-blue-50 text-blue-600 font-bold px-1.5 py-0.5 rounded uppercase">
                            {`${invoicePrefix}-${formatDigitsByLanguage(new Date(b.invoiceIssuedAt).getFullYear(), lang)}-${formatDigitsByLanguage(String(b.invoiceSerial).padStart(6, '0'), lang)}`}
                          </span>
                        ) : (
                          <span className="text-[9px] bg-slate-100 text-slate-700 font-bold px-1.5 py-0.5 rounded uppercase">
                            {t('provisional')}
                          </span>
                        )}
                      </div>
                      {b.chamberName && (
                        <span className="block text-[10px] text-slate-600 font-normal">{b.chamberName}</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-900">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                        {formatDateTime(b.slotTime)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right text-slate-900 font-medium">৳{formatDigitsByLanguage(b.fee, lang)}</td>
                    <td className="px-5 py-3.5 text-right">
                      {b.discount > 0 ? (
                        <span className="text-amber-600 font-medium">-৳{formatDigitsByLanguage(b.discount, lang)}</span>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right font-extrabold text-slate-900">৳{formatDigitsByLanguage(b.total, lang)}</td>
                    <td className="px-5 py-3.5">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold ${statusColors[b.paymentStatus.toLowerCase()] || 'bg-slate-100 text-slate-700'}`}>
                        {statusMap[b.paymentStatus.toLowerCase()] || b.paymentStatus}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2 justify-end">
                        {canCollect && (b.paymentStatus === 'pending' || b.paymentStatus === 'partially_paid') && (
                          <button
                            onClick={() => { setPayingBilling(b); setPayAmount(String(b.total)); setPayDiscount(String(b.discount)); setPayError(null); }}
                            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-600 text-[10px] font-bold rounded-lg transition-colors"
                          >
                            <Banknote className="h-3 w-3" />
                            {t('collect')}
                          </button>
                        )}
                        <button
                          onClick={() => handlePrintInvoice(b)}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 text-[10px] font-bold rounded-lg transition-colors"
                        >
                          <Printer className="h-3 w-3 text-slate-600" />
                          {t('print')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-between">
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
