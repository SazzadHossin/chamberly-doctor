'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  LifeBuoy,
  Plus,
  RefreshCw,
  AlertCircle,
  Loader2,
  Clock,
  CheckCircle2,
  X,
  MessageSquare,
  Send,
  HelpCircle,
  Inbox,
  User,
  ShieldCheck,
  CreditCard,
  Zap,
  Bug,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLang } from '@/context/LanguageContext';

interface Ticket {
  id: string;
  type: string;
  status: string;
  subject: string;
  message: string;
  createdAt: string;
  replyCount: number;
}

interface Reply {
  id: string;
  message: string;
  createdAt: string;
  userId: string;
  userDisplay: string;
  isAdminReply: boolean;
}

interface TicketDetail extends Ticket {
  replies: Reply[];
}

export default function SupportPage() {
  const router = useRouter();
  const { lang } = useLang();

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected Ticket state
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [ticketDetail, setTicketDetail] = useState<TicketDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Filter state
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [ticketType, setTicketType] = useState('general');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  
  // Category specific fields
  const [targetPlan, setTargetPlan] = useState('Premium');
  const [transactionId, setTransactionId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('bkash');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [affectedModule, setAffectedModule] = useState('Queue Management');

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Reply State
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const replyScrollRef = useRef<HTMLDivElement>(null);

  const fetchTickets = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/dashboard/support');
      if (!res.ok) {
        if (res.status === 403) {
          router.replace('/dashboard');
          return;
        }
        throw new Error(lang === 'en' ? 'Failed to load tickets' : 'টিকিট লোড করতে ব্যর্থ হয়েছে');
      }
      const data = await res.json();
      setTickets(data.tickets || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      if (showLoader) setLoading(false);
    }
  }, [lang, router]);

  const fetchTicketDetail = useCallback(async (ticketId: string) => {
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/dashboard/support/${ticketId}`);
      if (!res.ok) throw new Error(lang === 'en' ? 'Failed to load conversation' : 'মেসেজ লোড করতে ব্যর্থ');
      const data = await res.json();
      setTicketDetail(data.ticket);
    } catch {
      // silent
    } finally {
      setLoadingDetail(false);
    }
  }, [lang]);

  useEffect(() => {
    fetchTickets(true);
  }, [fetchTickets]);

  useEffect(() => {
    if (selectedTicketId) {
      fetchTicketDetail(selectedTicketId);
    } else {
      setTicketDetail(null);
    }
  }, [selectedTicketId, fetchTicketDetail]);

  useEffect(() => {
    if (replyScrollRef.current) {
      replyScrollRef.current.scrollTop = replyScrollRef.current.scrollHeight;
    }
  }, [ticketDetail]);

  function triggerToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function handleCreateTicket() {
    setModalError(null);

    let finalSubject = subject.trim();
    let finalMessage = message.trim();

    if (ticketType === 'subscription_upgrade') {
      finalSubject = lang === 'en' ? `Upgrade Request to ${targetPlan} Plan` : `${targetPlan} প্ল্যানে আপগ্রেডের রিকোয়েস্ট`;
      finalMessage = `${lang === 'en' ? 'Target Plan:' : 'আকাঙ্ক্ষিত প্ল্যান:'} ${targetPlan}\n\n${message.trim() || (lang === 'en' ? 'I would like to upgrade my subscription plan.' : 'আমি আমার সাবস্ক্রিপশন প্ল্যান আপগ্রেড করতে চাই।')}`;
    } else if (ticketType === 'payment_issue') {
      if (!transactionId.trim()) {
        setModalError(lang === 'en' ? 'Transaction ID is required for payment notice.' : 'পেমেন্ট নোটিশের জন্য Transaction ID প্রয়োজন।');
        return;
      }
      finalSubject = lang === 'en' ? `Payment Notice (${transactionId.trim()})` : `পেমেন্ট তথ্য (${transactionId.trim()})`;
      finalMessage = `${lang === 'en' ? 'Method:' : 'পেমেন্ট মাধ্যম:'} ${paymentMethod.toUpperCase()}\n${lang === 'en' ? 'Transaction ID:' : 'ট্রানজেকশন আইডি:'} ${transactionId.trim()}\n${lang === 'en' ? 'Amount:' : 'টাকার পরিমাণ:'} ${paymentAmount ? paymentAmount + ' BDT' : 'N/A'}\n\n${message.trim()}`;
    } else if (ticketType === 'bug_report') {
      if (!finalSubject) {
        finalSubject = lang === 'en' ? `Bug Report: ${affectedModule}` : `সমস্যা রিপোর্ট: ${affectedModule}`;
      }
      finalMessage = `${lang === 'en' ? 'Module:' : 'মডিউল:'} ${affectedModule}\n\n${message.trim()}`;
    }

    if (!finalSubject || !finalMessage) {
      setModalError(lang === 'en' ? 'Please fill in required fields.' : 'অনুগ্রহ করে প্রয়োজনীয় তথ্য পূরণ করুন।');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/dashboard/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: ticketType,
          subject: finalSubject,
          message: finalMessage,
        }),
      });

      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || (lang === 'en' ? 'Failed to submit ticket' : 'টিকিট জমা দিতে ব্যর্থ'));
      }

      const data = await res.json();
      setShowCreateModal(false);
      setSubject('');
      setMessage('');
      setTransactionId('');
      setPaymentAmount('');
      triggerToast(lang === 'en' ? 'Support ticket submitted successfully!' : 'সাপোর্ট টিকিট সফলভাবে জমা হয়েছে!');
      await fetchTickets(false);
      if (data.ticketId) {
        setSelectedTicketId(data.ticketId);
      }
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendReply() {
    if (!ticketDetail || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const res = await fetch(`/api/dashboard/support/${ticketDetail.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: replyText.trim() }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || (lang === 'en' ? 'Failed to post reply' : 'উত্তর পাঠাতে ব্যর্থ'));
      }
      setReplyText('');
      await fetchTicketDetail(ticketDetail.id);
      await fetchTickets(false);
      triggerToast(lang === 'en' ? 'Reply sent!' : 'উত্তর পাঠানো হয়েছে!');
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'Error');
    } finally {
      setSendingReply(false);
    }
  }

  function formatDateTime(isoStr: string) {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  }

  const categoryLabels: Record<string, { en: string; bn: string; color: string }> = {
    subscription_upgrade: { en: 'Upgrade Request', bn: 'প্ল্যান আপগ্রেড', color: 'bg-purple-50 text-purple-700 border-purple-200' },
    payment_issue: { en: 'Payment Notice', bn: 'পেমেন্ট নোটিশ', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    bug_report: { en: 'Bug Report', bn: 'সমস্যা রিপোর্ট', color: 'bg-rose-50 text-rose-700 border-rose-200' },
    billing: { en: 'Billing & Invoice', bn: 'বিলিং ও রসিদ', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    general: { en: 'General Query', bn: 'সাধারণ তথ্য', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  };

  const statusColors: Record<string, string> = {
    open: 'bg-amber-50 text-amber-700 border-amber-200',
    replied: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
    resolved: 'bg-slate-100 text-slate-700 border-slate-200',
    closed: 'bg-slate-100 text-slate-500 border-slate-200',
  };

  const statusLabels: Record<string, { en: string; bn: string }> = {
    open: { en: 'Open', bn: 'নতুন টিকিট' },
    replied: { en: 'Admin Replied', bn: 'উত্তর এসেছে' },
    in_progress: { en: 'In Progress', bn: 'প্রসেসিং হচ্ছে' },
    resolved: { en: 'Resolved', bn: 'সমাধান হয়েছে' },
    closed: { en: 'Closed', bn: 'বন্ধ' },
  };

  const filteredTickets = tickets.filter((t) => {
    if (statusFilter === 'open') return t.status === 'open';
    if (statusFilter === 'replied') return t.status === 'replied' || t.status === 'in_progress';
    if (statusFilter === 'closed') return t.status === 'closed' || t.status === 'resolved';
    return true;
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-[100] flex items-center gap-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-semibold px-4 py-3 rounded-xl shadow-xl animate-in slide-in-from-top-2">
          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          <span>{toast}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <LifeBuoy className="h-6 w-6 text-blue-600" />
            {lang === 'en' ? 'Support & Help Desk' : 'সাপোর্ট ও সাহায্য কেন্দ্র'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {lang === 'en'
              ? 'Request subscription upgrades, submit payment verification, or get help from our admin team.'
              : 'সাবস্ক্রিপশন আপগ্রেড, পেমেন্ট জমা দেওয়া বা যেকোনো সহায়তার জন্য অ্যাডমিন টিমকে জানান।'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchTickets(true)}
            disabled={loading}
            className="flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded-xl border border-slate-200 transition-colors text-xs font-semibold shadow-sm disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>{lang === 'en' ? 'Refresh' : 'রিফ্রেশ'}</span>
          </button>
          <button
            onClick={() => {
              setShowCreateModal(true);
              setModalError(null);
            }}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl transition-all text-xs font-bold shadow-md shadow-blue-500/20"
          >
            <Plus className="h-4 w-4" />
            <span>{lang === 'en' ? 'New Support Request' : 'নতুন রিকোয়েস্ট তৈরি করুন'}</span>
          </button>
        </div>
      </div>

      {/* Open Ticket Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-blue-600" />
                {lang === 'en' ? 'Submit Support Request' : 'সাপোর্ট রিকোয়েস্ট জমা দিন'}
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {modalError && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              {/* Category Selector Cards */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                  {lang === 'en' ? 'Select Topic / Category' : 'বিষয় নির্বাচন করুন'}
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: 'subscription_upgrade', label: lang === 'en' ? 'Plan Upgrade' : 'প্ল্যান আপগ্রেড', icon: Zap, color: 'text-purple-600 bg-purple-50' },
                    { id: 'payment_issue', label: lang === 'en' ? 'Payment Notice' : 'পেমেন্ট নোটিশ', icon: CreditCard, color: 'text-emerald-600 bg-emerald-50' },
                    { id: 'bug_report', label: lang === 'en' ? 'Report Problem' : 'সমস্যার রিপোর্ট', icon: Bug, color: 'text-rose-600 bg-rose-50' },
                    { id: 'general', label: lang === 'en' ? 'General Help' : 'সাধারণ তথ্য', icon: LifeBuoy, color: 'text-blue-600 bg-blue-50' },
                  ].map((cat) => {
                    const IconComp = cat.icon;
                    const isSelected = ticketType === cat.id;
                    return (
                      <div
                        key={cat.id}
                        onClick={() => setTicketType(cat.id)}
                        className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-500/20'
                            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className={`p-2 rounded-lg ${cat.color}`}>
                          <IconComp className="h-4 w-4" />
                        </div>
                        <span className="text-xs font-bold text-slate-800">{cat.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic Form Fields */}
              {ticketType === 'subscription_upgrade' && (
                <div className="p-4 bg-purple-50/50 border border-purple-100 rounded-xl space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'en' ? 'Target Subscription Plan' : 'আকাঙ্ক্ষিত প্ল্যান'}
                    </label>
                    <select
                      value={targetPlan}
                      onChange={(e) => setTargetPlan(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                    >
                      <option value="Pro">Pro Plan (Multiple Chambers)</option>
                      <option value="Premium">Premium Plan (Unlimited Access)</option>
                    </select>
                  </div>
                </div>
              )}

              {ticketType === 'payment_issue' && (
                <div className="p-4 bg-emerald-50/50 border border-emerald-100 rounded-xl space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {lang === 'en' ? 'Payment Method' : 'পেমেন্ট মাধ্যম'}
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      >
                        <option value="bkash">bKash</option>
                        <option value="nagad">Nagad</option>
                        <option value="bank">Bank Transfer</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {lang === 'en' ? 'Amount (BDT)' : 'টাকার পরিমাণ'}
                      </label>
                      <input
                        type="text"
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        placeholder="e.g. 1000"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'en' ? 'Transaction ID / Reference' : 'ট্রানজেকশন আইডি (TrxID)'} *
                    </label>
                    <input
                      type="text"
                      required
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      placeholder="e.g. TRX9827361"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>
              )}

              {ticketType === 'bug_report' && (
                <div className="p-4 bg-rose-50/50 border border-rose-100 rounded-xl space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'en' ? 'Affected Module' : 'সমস্যাযুক্ত অংশ'}
                    </label>
                    <select
                      value={affectedModule}
                      onChange={(e) => setAffectedModule(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                    >
                      <option value="Queue Management">Queue Management (লাইভ সিরিয়াল)</option>
                      <option value="Appointments">Appointments (অ্যাপয়েন্টমেন্ট বুকিং)</option>
                      <option value="Prescriptions">Prescriptions (প্রেসক্রিপশন এডিটর)</option>
                      <option value="Billing & Payments">Billing & Payments (ফি কালেকশন)</option>
                      <option value="My Chambers">My Chambers (চেম্বর সেটিং)</option>
                      <option value="Settings">Settings (প্রোফাইল/পাসওয়ার্ড)</option>
                      <option value="Other">Other / অন্যান্য</option>
                    </select>
                  </div>
                </div>
              )}

              {ticketType === 'general' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {lang === 'en' ? 'Subject' : 'বিষয়'} *
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={lang === 'en' ? 'e.g. Query regarding multi-chamber setup' : 'যেমন: চেম্বার যুক্ত করা নিয়ে প্রশ্ন'}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {lang === 'en' ? 'Message / Description' : 'বিস্তারিত বিবরণ'} *
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={4}
                  placeholder={lang === 'en' ? 'Describe your request or issue in detail...' : 'আপনার অনুরোধ বা সমস্যার কথা বিস্তারিত লিখুন...'}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50">
              <button
                onClick={() => setShowCreateModal(false)}
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-all"
              >
                {lang === 'en' ? 'Cancel' : 'বাতিল'}
              </button>
              <button
                onClick={handleCreateTicket}
                disabled={submitting}
                className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-blue-500/20"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {submitting ? (lang === 'en' ? 'Submitting...' : 'জমা হচ্ছে...') : (lang === 'en' ? 'Submit Request' : 'রিকোয়েস্ট জমা দিন')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Tickets List */}
        <div className="lg:col-span-1 space-y-4">
          {/* Status Filter Tabs */}
          <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
            {[
              { id: 'all', label: lang === 'en' ? 'All' : 'সব' },
              { id: 'open', label: lang === 'en' ? 'Open' : 'নতুন' },
              { id: 'replied', label: lang === 'en' ? 'Replied' : 'উত্তর এসেছে' },
              { id: 'closed', label: lang === 'en' ? 'Closed' : 'বন্ধ' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  statusFilter === f.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {loading && tickets.length === 0 ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-24 bg-white animate-pulse rounded-2xl border border-slate-200" />
              ))}
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="py-12 text-center bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
              <Inbox className="h-10 w-10 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">
                {lang === 'en' ? 'No support tickets found.' : 'কোনো সাপোর্ট রিকোয়েস্ট পাওয়া যায়নি।'}
              </p>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                {lang === 'en'
                  ? 'Need help? Click "New Support Request" to talk to our team.'
                  : 'সাহায্য প্রয়োজন? "নতুন রিকোয়েস্ট তৈরি করুন" বাটনে ক্লিক করুন।'}
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[68vh] overflow-y-auto pr-1">
              {filteredTickets.map((tk) => {
                const catObj = categoryLabels[tk.type] || categoryLabels.general;
                const statusObj = statusLabels[tk.status] || { en: tk.status, bn: tk.status };
                const isSelected = selectedTicketId === tk.id;

                return (
                  <div
                    key={tk.id}
                    onClick={() => setSelectedTicketId(tk.id)}
                    className={`bg-white rounded-2xl border p-4 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-blue-600 shadow-md ring-2 ring-blue-500/10'
                        : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${catObj.color}`}>
                        {lang === 'en' ? catObj.en : catObj.bn}
                      </span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${statusColors[tk.status] || 'bg-slate-100 text-slate-700'}`}>
                        {lang === 'en' ? statusObj.en : statusObj.bn}
                      </span>
                    </div>

                    <h3 className="text-xs font-bold text-slate-900 line-clamp-1 mb-1">{tk.subject}</h3>
                    <p className="text-xs text-slate-500 line-clamp-2 mb-3">{tk.message}</p>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3 shrink-0" />
                        {formatDateTime(tk.createdAt)}
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md text-[10px]">
                        <MessageSquare className="h-3 w-3 shrink-0" />
                        {tk.replyCount} {lang === 'en' ? 'Replies' : 'উত্তর'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Conversation Box */}
        <div className="lg:col-span-2">
          {selectedTicketId ? (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col h-[70vh] shadow-sm">
              {/* Conversation Header */}
              <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${categoryLabels[ticketDetail?.type || '']?.color || 'bg-blue-50 text-blue-700'}`}>
                      {ticketDetail ? (lang === 'en' ? categoryLabels[ticketDetail.type]?.en : categoryLabels[ticketDetail.type]?.bn) : '—'}
                    </span>
                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${statusColors[ticketDetail?.status || ''] || 'bg-slate-100'}`}>
                      {ticketDetail ? (lang === 'en' ? statusLabels[ticketDetail.status]?.en : statusLabels[ticketDetail.status]?.bn) : '—'}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-slate-900">
                    {ticketDetail?.subject || '...'}
                  </h2>
                </div>
                <button
                  onClick={() => setSelectedTicketId(null)}
                  className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors lg:hidden"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {loadingDetail && !ticketDetail ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-2">
                  <Loader2 className="h-6 w-6 text-blue-600 animate-spin" />
                  <span className="text-xs text-slate-500">{lang === 'en' ? 'Loading thread...' : 'মেসেজ লোড হচ্ছে...'}</span>
                </div>
              ) : ticketDetail ? (
                <>
                  {/* Messages Stream */}
                  <div
                    ref={replyScrollRef}
                    className="flex-1 p-6 overflow-y-auto space-y-4 bg-slate-50/30"
                  >
                    {/* Original Ticket Message */}
                    <div className="bg-blue-50/60 border border-blue-100 rounded-2xl p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs text-blue-900 font-semibold border-b border-blue-100/80 pb-2">
                        <span className="flex items-center gap-1.5">
                          <User className="h-3.5 w-3.5 text-blue-600" />
                          {lang === 'en' ? 'Original Request' : 'মূল রিকোয়েস্ট'}
                        </span>
                        <span className="text-[11px] text-blue-600/70">{formatDateTime(ticketDetail.createdAt)}</span>
                      </div>
                      <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {ticketDetail.message}
                      </p>
                    </div>

                    {/* Replies Thread */}
                    {ticketDetail.replies && ticketDetail.replies.length > 0 ? (
                      ticketDetail.replies.map((r) => (
                        <div
                          key={r.id}
                          className={`flex flex-col ${r.isAdminReply ? 'items-start' : 'items-end'}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-2xl p-4 space-y-1.5 border shadow-sm ${
                              r.isAdminReply
                                ? 'bg-white border-blue-200 text-slate-900'
                                : 'bg-blue-600 border-blue-600 text-white'
                            }`}
                          >
                            <div
                              className={`flex items-center justify-between gap-4 text-[11px] font-semibold border-b pb-1.5 ${
                                r.isAdminReply ? 'border-slate-100 text-blue-600' : 'border-blue-500 text-blue-100'
                              }`}
                            >
                              <span className="flex items-center gap-1">
                                {r.isAdminReply ? (
                                  <>
                                    <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
                                    {lang === 'en' ? 'Admin Support' : 'অ্যাডমিন সাপোর্ট'}
                                  </>
                                ) : (
                                  <>
                                    <User className="h-3.5 w-3.5" />
                                    {lang === 'en' ? 'You' : 'আপনি'}
                                  </>
                                )}
                              </span>
                              <span className="opacity-80 text-[10px]">{formatDateTime(r.createdAt)}</span>
                            </div>
                            <p className="text-xs whitespace-pre-wrap leading-relaxed font-normal">
                              {r.message}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="py-6 text-center text-xs text-slate-400">
                        {lang === 'en' ? 'No replies yet. Admin will respond shortly.' : 'এখনো কোনো উত্তর আসেনি। অ্যাডমিন শীঘ্রই উত্তর দেবেন।'}
                      </div>
                    )}
                  </div>

                  {/* Reply Input Box */}
                  <div className="p-4 border-t border-slate-200 bg-white">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSendReply();
                          }
                        }}
                        placeholder={lang === 'en' ? 'Type your reply...' : 'আপনার উত্তর লিখুন...'}
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                      />
                      <button
                        onClick={handleSendReply}
                        disabled={sendingReply || !replyText.trim()}
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-5 py-2.5 rounded-xl transition-all text-xs font-bold shrink-0 shadow-md shadow-blue-500/10"
                      >
                        {sendingReply ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        <span>{lang === 'en' ? 'Send' : 'পাঠান'}</span>
                      </button>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl h-[70vh] flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
                <MessageSquare className="h-8 w-8" />
              </div>
              <div className="space-y-1 max-w-sm">
                <h3 className="text-base font-bold text-slate-900">
                  {lang === 'en' ? 'Select a Support Ticket' : 'একটি রিকোয়েস্ট সিলেক্ট করুন'}
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {lang === 'en'
                    ? 'Click on any support ticket from the left list to view conversation history and reply.'
                    : 'বামের তালিকা থেকে যেকোনো টিকিটে ক্লিক করে বিস্তারিত মেসেজ ও অ্যাডমিনের উত্তর দেখুন।'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
