'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  FileText,
  CheckCircle,
  Eye,
  Download,
  Loader2,
  X,
} from 'lucide-react';
import { useLang } from '@/context/LanguageContext';

const translations = {
  en: {
    title: 'Doctor Verifications',
    subtitle: 'Review BMDC Certificates and NID documents to activate doctor portals.',
    refresh: 'Refresh',
    noDocs: 'No verification requests found.',
    noFilesUploaded: 'No files uploaded yet',
    doctor: 'Doctor Info',
    documents: 'Uploaded Documents',
    status: 'Status',
    date: 'Submitted',
    approved: 'Verified & Approved',
    rejected: 'Rejected / Archived',
    pending: 'Pending Verification',
    all: 'All',
    requestMoreInfo: 'Info Requested',
    bmdcNo: 'BMDC Registration No.',
    experience: 'Experience',
    education: 'Education',
    approveBtn: 'Approve Profile',
    rejectBtn: 'Reject',
    requestInfoBtn: 'Request Info',
    actionSuccess: 'Verification processed successfully.',
    preview: 'Preview',
    download: 'Download',
    
    // Modal
    modalTitle: 'Provide Verification Details',
    modalDesc: 'Submit a reason for rejection or additional information requested.',
    submit: 'Confirm',
    cancel: 'Cancel',
    reasonLabel: 'Reason / Feedback Message',
    reasonPlaceholder: 'Describe why this account is rejected or what details are missing...',
  },
  bn: {
    title: 'ডাক্তার লাইসেন্স যাচাইকরণ',
    subtitle: 'ডক্টর পোর্টাল চালু করতে BMDC সার্টিফিকেট ও NID ফাইল পর্যালোচনা করুন।',
    refresh: 'রিফ্রেশ',
    noDocs: 'কোনো যাচাইকরণ অনুরোধ পাওয়া যায়নি।',
    noFilesUploaded: 'কোনো ফাইল আপলোড করা হয়নি',
    doctor: 'ডাক্তারের তথ্য',
    documents: 'আপলোড করা ডকুমেন্টসমূহ',
    status: 'স্ট্যাটাস',
    date: 'জমা দেওয়ার তারিখ',
    approved: 'অনুমোদিত ও সক্রিয়',
    rejected: 'প্রত্যাখ্যাত / আর্কাইভড',
    pending: 'যাচাইয়ের অপেক্ষায়',
    all: 'সব',
    requestMoreInfo: 'তথ্য অনুরোধ করা হয়েছে',
    bmdcNo: 'BMDC রেজিস্ট্রেশন নম্বর',
    experience: 'অভিজ্ঞতা',
    education: 'শিক্ষাগত যোগ্যতা',
    approveBtn: 'পোর্টাল অনুমোদন করুন',
    rejectBtn: 'প্রত্যাখ্যান',
    requestInfoBtn: 'তথ্য অনুরোধ',
    actionSuccess: 'অনুরোধটি সফলভাবে প্রসেস করা হয়েছে।',
    preview: 'প্রিভিউ',
    download: 'ডাউনলোড',
    
    // Modal
    modalTitle: 'তথ্য প্রদান করুন',
    modalDesc: 'প্রত্যাখ্যান বা অতিরিক্ত তথ্য চাওয়ার কারণ উল্লেখ করুন।',
    submit: 'নিশ্চিত করুন',
    cancel: 'বাতিল',
    reasonLabel: 'কারণ / বার্তা',
    reasonPlaceholder: 'কেন প্রত্যাখ্যান করা হচ্ছে বা কী তথ্য লাগবে তা বিস্তারিত লিখুন...',
  },
};

interface Document {
  id: string;
  type: string;
  fileUrl: string;
  fileName?: string;
  createdAt: string;
}

interface Doctor {
  fullNameEn: string | null;
  fullNameBn: string | null;
  email: string | null;
  phone: string | null;
  slug?: string;
  specialty?: string;
  bmdcNumber: string;
  experience?: number | null;
  education?: string | null;
  documents?: Document[];
}

interface VerificationLog {
  id: string;
  tenantId?: string;
  doctorId: string;
  status: string;
  reason?: string | null;
  createdAt: string;
  tenantStatus?: string;
  documents?: Document[];
  doctor: Doctor | null;
}

export default function AdminVerificationsPage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [logs, setLogs] = useState<VerificationLog[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<'pending' | 'approved' | 'all'>('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Action states
  const [actionLog, setActionLog] = useState<VerificationLog | null>(null);
  const [actionType, setActionType] = useState<'rejected' | 'request_more_info' | null>(null);
  const [reason, setReason] = useState('');
  const [processing, setProcessing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Document preview states
  const [previewDocUrl, setPreviewDocUrl] = useState<string | null>(null);
  const [previewDocTitle, setPreviewDocTitle] = useState<string | null>(null);

  const fetchVerifications = useCallback(async (showLoader = false, status = selectedStatus) => {
    if (showLoader) setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/verifications?status=${status}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to load verifications data.');
      const data = await res.json();
      setLogs(data.verifications || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      if (showLoader) setLoading(false);
    }
  }, [selectedStatus]);

  useEffect(() => {
    fetchVerifications(true, selectedStatus);
  }, [selectedStatus]);

  function triggerToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function handleDownload(fileUrl: string, fileName: string) {
    try {
      const res = await fetch(fileUrl, { credentials: 'include' });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const ext = fileUrl.split('?')[0].split('.').pop() || 'file';
      const safeFileName = `${fileName.replace(/\s+/g, '_')}.${ext}`;
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = safeFileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch {
      // fallback: open in new tab
      window.open(fileUrl, '_blank');
    }
  }

  async function handleApprove(id: string) {
    if (!confirm('Are you sure you want to approve this doctor\'s licence and activate their tenant workspace?')) return;
    setProcessing(true);
    try {
      const res = await fetch('/api/admin/verifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verificationId: id, status: 'approved' }),
      });
      if (!res.ok) throw new Error('Failed to process approval');
      triggerToast(t.actionSuccess);
      await fetchVerifications(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setProcessing(false);
    }
  }

  async function handleSubmitAction() {
    if (!actionLog || !actionType) return;
    if (!reason.trim()) {
      alert('Please provide a reason or feedback message.');
      return;
    }
    setProcessing(true);
    try {
      const res = await fetch('/api/admin/verifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verificationId: actionLog.id,
          status: actionType,
          reason: reason.trim(),
        }),
      });
      if (!res.ok) throw new Error('Failed to process action');
      setActionLog(null);
      setActionType(null);
      setReason('');
      triggerToast(t.actionSuccess);
      await fetchVerifications(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error');
    } finally {
      setProcessing(false);
    }
  }

  function formatDateTime(isoStr: string) {
    const d = new Date(isoStr);
    const locale = lang === 'bn' ? 'bn-BD' : 'en-GB';
    return d.toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  const statusColors: Record<string, string> = {
    approved: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
    pending: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
    rejected: 'bg-red-500/15 text-red-400 border-red-500/25',
    request_more_info: 'bg-blue-500/15 text-blue-400 border-blue-500/25',
  };

  const statusLabels: Record<string, string> = {
    approved: t.approved,
    pending: t.pending,
    rejected: t.rejected,
    request_more_info: t.requestMoreInfo || 'Info Requested',
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-[100] flex items-center gap-2 bg-purple-900/90 border border-purple-700 text-purple-200 text-xs font-semibold px-4 py-3 rounded-xl shadow-xl animate-in slide-in-from-top-2">
          <CheckCircle className="h-4 w-4 text-purple-400" />
          {toast}
        </div>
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
        <button
          onClick={() => fetchVerifications(true, selectedStatus)}
          disabled={loading}
          className="flex items-center gap-2 bg-white/80 hover:bg-slate-100 disabled:opacity-50 text-slate-700 hover:text-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 transition-colors text-xs font-semibold shadow-sm"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{t.refresh}</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        {(['pending', 'approved', 'all'] as const).map((status) => {
          const isActive = selectedStatus === status;
          const label = status === 'pending' ? t.pending : status === 'approved' ? t.approved : t.all;
          return (
            <button
              key={status}
              onClick={() => {
                setSelectedStatus(status);
                fetchVerifications(true, status);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 flex items-center gap-2 ${
                isActive
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-500/20'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span>{label}</span>
              {status === 'pending' && logs.length > 0 && selectedStatus === 'pending' && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-white/25 text-white font-black">
                  {logs.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3.5 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-400 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Modal for Reject / Request Info */}
      {actionLog && actionType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-purple-500" />
                {t.modalTitle}
              </h3>
              <button
                onClick={() => { setActionLog(null); setActionType(null); }}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">{t.modalDesc}</p>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{t.reasonLabel}</label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={4}
                  placeholder={t.reasonPlaceholder}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-purple-500 focus:bg-white resize-none transition-colors"
                />
              </div>
            </div>
            <div className="flex gap-3 px-5 pb-5">
              <button
                onClick={() => { setActionLog(null); setActionType(null); }}
                disabled={processing}
                className="flex-1 py-2.5 text-xs font-semibold text-slate-700 hover:text-slate-900 border border-slate-200 rounded-xl hover:bg-slate-50"
              >
                {t.cancel}
              </button>
              <button
                onClick={handleSubmitAction}
                disabled={processing || !reason.trim()}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-colors shadow-sm"
              >
                {processing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {t.submit}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Verification logs list */}
      {loading && logs.length === 0 ? (
        <div className="space-y-4">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="h-44 bg-slate-50 border border-slate-200 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <div className="py-20 text-center bg-white border border-slate-200 rounded-2xl shadow-sm">
          <ShieldCheck className="h-10 w-10 text-slate-400 mx-auto mb-2" />
          <p className="text-xs font-medium text-slate-600">{t.noDocs}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {logs.map((log) => {
            const doc = log.doctor;
            const docDisplayName = doc
              ? (lang === 'en'
                ? doc.fullNameEn || doc.fullNameBn || doc.email || doc.phone
                : doc.fullNameBn || doc.fullNameEn || doc.email || doc.phone)
              : 'Unknown Doctor';
            const avatarInitial = docDisplayName ? docDisplayName.charAt(0).toUpperCase() : 'D';

            // Resilient documents extraction from both root log and nested doctor object
            const docs = (log.documents && log.documents.length > 0)
              ? log.documents
              : (log.doctor?.documents && log.doctor.documents.length > 0)
                ? log.doctor.documents
                : [];

            return (
              <div key={log.id} className="glass-card rounded-2xl border border-slate-200 p-5 flex flex-col md:flex-row gap-6 shadow-sm">
                {/* Doctor details */}
                <div className="flex-1 space-y-3.5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white text-sm font-extrabold shadow-sm">
                      {avatarInitial}
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {docDisplayName}
                      </h3>
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-bold border mt-1 ${statusColors[log.status] || 'bg-slate-100 text-slate-700'}`}>
                        {statusLabels[log.status] || log.status}
                      </span>
                    </div>
                  </div>

                  {doc && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-slate-200 pt-3">
                      <div>
                        <span className="text-[10px] text-slate-600 font-bold block uppercase tracking-wider">{t.bmdcNo}</span>
                        <span className="text-slate-900 font-semibold mt-0.5 block">{doc.bmdcNumber}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-600 font-bold block uppercase tracking-wider">{t.experience}</span>
                        <span className="text-slate-900 font-semibold mt-0.5 block">{doc.experience != null ? `${doc.experience} Years` : '—'}</span>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-[10px] text-slate-600 font-bold block uppercase tracking-wider">{t.education}</span>
                        <span className="text-slate-700 mt-0.5 block">{doc.education || '—'}</span>
                      </div>
                    </div>
                  )}

                  {log.reason && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700">
                      <strong className="text-slate-700 block mb-0.5">Admin Comment:</strong>
                      {log.reason}
                    </div>
                  )}
                </div>

                {/* Document attachments & Actions */}
                <div className="w-full md:w-80 bg-white/70 backdrop-blur-md border border-slate-200/80 rounded-3xl p-5 shadow-sm flex flex-col justify-between gap-5 relative overflow-hidden">
                  {/* Background decoration */}
                  <div className="absolute -top-10 -right-10 w-32 h-32 bg-purple-500/5 rounded-full blur-2xl pointer-events-none" />
                  
                  <div className="space-y-4 relative z-10">
                    <h4 className="text-[11px] font-extrabold text-slate-800 uppercase tracking-widest flex items-center gap-2">
                      <div className="p-1.5 bg-purple-100 rounded-lg text-purple-600">
                        <FileText className="h-3.5 w-3.5" />
                      </div>
                      {t.documents}
                      {docs.length > 0 && (
                        <span className="ml-auto text-[10px] font-extrabold px-2 py-0.5 bg-purple-100 text-purple-700 rounded-full">
                          {docs.length}
                        </span>
                      )}
                    </h4>

                    {docs.length === 0 ? (
                      <div className="py-6 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                        <FileText className="h-8 w-8 text-slate-300 mb-2" />
                        <p className="text-xs text-slate-500 font-medium">{t.noFilesUploaded}</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {docs.map((d) => {
                          const isPdf = d.fileUrl.toLowerCase().split('?')[0].endsWith('.pdf');
                          return (
                            <div
                              key={d.id}
                              onClick={() => {
                                setPreviewDocUrl(d.fileUrl);
                                setPreviewDocTitle(d.type.replace(/_/g, ' ').toUpperCase());
                              }}
                              className="group relative flex items-center justify-between p-3 bg-white border border-slate-200/90 rounded-2xl hover:border-purple-300 hover:shadow-md hover:shadow-purple-500/10 transition-all duration-200 cursor-pointer"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {/* Thumbnail or PDF badge */}
                                <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200/80 overflow-hidden relative shadow-inner">
                                  {isPdf ? (
                                    <div className="flex flex-col items-center justify-center">
                                      <FileText className="h-4 w-4 text-rose-500" />
                                      <span className="text-[7px] font-black text-rose-600 tracking-tighter leading-none mt-0.5">PDF</span>
                                    </div>
                                  ) : (
                                    /* eslint-disable-next-line @next/next/no-img-element */
                                    <img
                                      src={d.fileUrl}
                                      alt={d.type}
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        (e.target as HTMLElement).style.display = 'none';
                                      }}
                                    />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <span className="text-[13px] text-slate-800 font-bold block capitalize truncate group-hover:text-purple-600 transition-colors">
                                    {d.type.replace(/_/g, ' ')}
                                  </span>
                                  <span className="text-[10px] text-slate-500 font-medium block mt-0.5">
                                    {formatDateTime(d.createdAt)}
                                  </span>
                                </div>
                              </div>
                              <div
                                className="flex items-center gap-1.5 shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPreviewDocUrl(d.fileUrl);
                                    setPreviewDocTitle(d.type.replace(/_/g, ' ').toUpperCase());
                                  }}
                                  title={t.preview}
                                  className="p-2 rounded-xl bg-slate-100 hover:bg-purple-100 text-slate-600 hover:text-purple-600 transition-colors"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  title={t.download}
                                  onClick={() => handleDownload(d.fileUrl, d.type.replace(/_/g, ' '))}
                                  className="p-2 rounded-xl bg-slate-100 hover:bg-emerald-100 text-slate-600 hover:text-emerald-600 transition-colors"
                                >
                                  <Download className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Actions buttons */}
                  {log.status === 'pending' && (
                    <div className="flex flex-col gap-2.5 pt-4 border-t border-slate-200/60 relative z-10">
                      <button
                        onClick={() => handleApprove(log.id)}
                        disabled={processing}
                        className="w-full py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white shadow-lg shadow-emerald-500/20 text-[13px] font-bold rounded-xl transition-all duration-300 flex items-center justify-center gap-2 group"
                      >
                        <CheckCircle className="h-4 w-4 group-hover:scale-110 transition-transform" />
                        {t.approveBtn}
                      </button>
                      
                      <div className="flex gap-2.5">
                        <button
                          onClick={() => { setActionLog(log); setActionType('rejected'); setReason(''); }}
                          disabled={processing}
                          className="flex-1 py-2 bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-700 hover:text-red-600 shadow-sm text-[12px] font-bold rounded-xl transition-all duration-300 flex items-center justify-center gap-1.5"
                          title={t.rejectBtn}
                        >
                          <X className="h-3.5 w-3.5" />
                          {t.rejectBtn}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Document Preview Modal */}
      {previewDocUrl && previewDocTitle && (
        <DocumentPreviewModal
          url={previewDocUrl}
          title={previewDocTitle}
          onDownload={(url, title) => handleDownload(url, title)}
          onClose={() => {
            setPreviewDocUrl(null);
            setPreviewDocTitle(null);
          }}
        />
      )}
    </div>
  );
}

interface PreviewModalProps {
  url: string;
  title: string;
  onDownload?: (url: string, title: string) => void;
  onClose: () => void;
}

function DocumentPreviewModal({ url, title, onDownload, onClose }: PreviewModalProps) {
  const isPdf = url.toLowerCase().split('?')[0].endsWith('.pdf');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-4xl h-[88vh] bg-white border border-slate-200 rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-fade-in-up">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-purple-100 text-purple-600 rounded-lg">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 truncate max-w-xs sm:max-w-md">{title}</h2>
              <span className="text-[11px] text-slate-500 font-medium">{isPdf ? 'PDF Document' : 'Image Scan'}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (onDownload) {
                  onDownload(url, title);
                } else {
                  window.open(url, '_blank');
                }
              }}
              className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-500 hover:text-slate-800 transition-colors p-2 rounded-xl hover:bg-slate-200/60"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 bg-slate-100/60 p-4 flex items-center justify-center overflow-auto">
          {isPdf ? (
            <iframe
              src={`${url}#toolbar=1`}
              className="w-full h-full border-0 rounded-2xl bg-white shadow-inner"
              title={title}
            />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={url}
              alt={title}
              className="max-w-full max-h-[75vh] object-contain rounded-xl shadow-md border border-slate-200/80 bg-white"
            />
          )}
        </div>
      </div>
    </div>
  );
}
