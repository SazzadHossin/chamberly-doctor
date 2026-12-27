'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ShieldAlert,
  Inbox,
  RefreshCw,
  Search,
  MessageSquare,
  Clock,
  User,
  Send,
  Loader2,
  AlertCircle,
  CheckCircle,
  HelpCircle,
  Unlock,
  Lock,
} from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';

const translations = {
  en: {
    title: 'Support Tickets Resolver',
    subtitle: 'Manage, reply, and resolve user-submitted support inquiries.',
    refresh: 'Refresh',
    noTickets: 'No support tickets found matching current filters.',
    status: 'Status',
    category: 'Category',
    user: 'Submitted By',
    submitted: 'Submitted',
    replies: 'Replies',
    all: 'All',
    open: 'Open',
    replied: 'Replied',
    closed: 'Closed',
    searchPlaceholder: 'Search by subject or user...',
    
    // Categories
    bug: 'Bug Report',
    feature: 'Feature Request',
    billing: 'Billing Issue',
    general: 'General Inquiry',
    
    // Details
    ticketThread: 'Ticket Conversation',
    markClosed: 'Close Ticket',
    markOpen: 'Re-open Ticket',
    replyPlaceholder: 'Type a reply to the user...',
    send: 'Send Reply',
    sending: 'Sending...',
    successClose: 'Ticket closed successfully.',
    successOpen: 'Ticket re-opened.',
    successReply: 'Reply posted to user.',
    userRole: 'Doctor / Assistant',
    adminRole: 'Support Staff (You)',
    loadingThread: 'Loading conversation thread...',
    ticketClosedNote: 'This ticket is closed. Re-open it to reply.',
    selectTicketPrompt: 'Select a ticket from the left panel to load user info, view chat logs, and post replies.',
    userLabel: 'User',
    previous: 'Previous',
    next: 'Next',
  },
  bn: {
    title: 'সাপোর্ট টিকিট সমাধানকারী',
    subtitle: 'ব্যবহারকারীদের পাঠানো টিকিট পরিচালনা করুন, উত্তর দিন এবং সমাধান করুন।',
    refresh: 'রিফ্রেশ',
    noTickets: 'কোনো সাপোর্ট টিকিট পাওয়া যায়নি।',
    status: 'স্ট্যাটাস',
    category: 'ক্যাটাগরি',
    user: 'জমাদানকারী',
    submitted: 'জমা দেওয়া হয়েছে',
    replies: 'উত্তরসমূহ',
    all: 'সব',
    open: 'চলমান',
    replied: 'উত্তর দেওয়া হয়েছে',
    closed: 'বন্ধ',
    searchPlaceholder: 'বিষয় বা ব্যবহারকারী দিয়ে খুঁজুন...',
    
    // Categories
    bug: 'বাগ রিপোর্ট (ত্রুটি)',
    feature: 'ফিচারের অনুরোধ',
    billing: 'বিলিং সংক্রান্ত',
    general: 'সাধারণ জিজ্ঞাসা',
    
    // Details
    ticketThread: 'টিকিট কথোপকথন',
    markClosed: 'টিকিট বন্ধ করুন',
    markOpen: 'টিকিট পুনরায় খুলুন',
    replyPlaceholder: 'ব্যবহারকারীকে উত্তর দিতে লিখুন...',
    send: 'উত্তর পাঠান',
    sending: 'পাঠানো হচ্ছে...',
    successClose: 'টিকিট সফলভাবে বন্ধ করা হয়েছে।',
    successOpen: 'টিকিট পুনরায় খোলা হয়েছে।',
    successReply: 'উত্তর ব্যবহারকারীর কাছে পাঠানো হয়েছে।',
    userRole: 'ডাক্তার / সহকারী',
    adminRole: 'সাপোর্ট স্টাফ (আপনি)',
    loadingThread: 'কথোপকথন লোড হচ্ছে...',
    ticketClosedNote: 'এই টিকিটটি বন্ধ করা হয়েছে। উত্তর দিতে পুনরায় এটি খুলুন।',
    selectTicketPrompt: 'ব্যবহারকারীর তথ্য, চ্যাট হিস্ট্রি এবং উত্তর দিতে বাম প্যানেল থেকে একটি টিকিট নির্বাচন করুন।',
    userLabel: 'ব্যবহারকারী',
    previous: 'পূর্ববর্তী',
    next: 'পরবর্তী',
  },
};

interface Ticket {
  id: string;
  type: string;
  status: string;
  subject: string;
  message: string;
  createdAt: string;
  userEmail: string | null;
  userPhone: string | null;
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

export default function AdminSupportPage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected Ticket state
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [ticketDetail, setTicketDetail] = useState<TicketDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Filter & Search states
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Reply state
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement>(null);

  const fetchTickets = useCallback(async (p = 1, showLoader = false, s = searchQuery, filter = statusFilter) => {
    if (showLoader) setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/support?status=${filter}&page=${p}&search=${encodeURIComponent(s)}`);
      if (!res.ok) throw new Error('Failed to fetch tickets');
      const data = await res.json();
      setTickets(data.tickets);
      if (data.pagination) {
        setPage(data.pagination.page);
        setTotalPages(data.pagination.totalPages);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      if (showLoader) setLoading(false);
    }
  }, [searchQuery, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTickets(1, true, searchQuery, statusFilter);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery, statusFilter, fetchTickets]);
  const fetchTicketDetail = useCallback(async (ticketId: string) => {
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/admin/support/${ticketId}`);
      if (!res.ok) throw new Error('Failed to load details');
      const data = await res.json();
      setTicketDetail(data.ticket);
    } catch {
      // silently handle detail load failure
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    if (selectedTicketId) {
      fetchTicketDetail(selectedTicketId);
    } else {
      setTicketDetail(null);
    }
  }, [selectedTicketId, fetchTicketDetail]);

  useEffect(() => {
    if (threadEndRef.current) {
      threadEndRef.current.scrollTop = threadEndRef.current.scrollHeight;
    }
  }, [ticketDetail]);

  function triggerToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function handleSendReply() {
    if (!ticketDetail || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const res = await fetch(`/api/admin/support/${ticketDetail.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: replyText }),
      });
      if (!res.ok) throw new Error('Failed to send reply');
      setReplyText('');
      triggerToast(t.successReply);
      await fetchTicketDetail(ticketDetail.id);
      await fetchTickets(page, false, searchQuery, statusFilter);
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'Error');
    } finally {
      setSendingReply(false);
    }
  }

  async function updateTicketStatus(newStatus: string) {
    if (!ticketDetail) return;
    try {
      const res = await fetch(`/api/admin/support/${ticketDetail.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error('Failed to update status');
      triggerToast(newStatus === 'closed' ? t.successClose : t.successOpen);
      await fetchTicketDetail(ticketDetail.id);
      await fetchTickets(page, false, searchQuery, statusFilter);
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'Error');
    }
  }

  function formatDateTime(isoStr: string) {
    const d = new Date(isoStr);
    const dateStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
    return formatDigitsByLanguage(dateStr, lang);
  }

  const categoryLabels: Record<string, string> = {
    bug: t.bug,
    feature: t.feature,
    billing: t.billing,
    general: t.general,
  };

  const statusColors: Record<string, string> = {
    open: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
    replied: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
    closed: 'bg-slate-100 text-slate-700 border border-slate-200',
  };

  const statusLabels: Record<string, string> = {
    all: t.all,
    open: t.open,
    replied: t.replied,
    closed: t.closed,
  };

  // Server-side filtering is active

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
            <ShieldAlert className="h-5 w-5 text-purple-500" />
            {t.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-1">{t.subtitle}</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchTickets(page, true, searchQuery, statusFilter)}
            disabled={loading}
            className="flex items-center gap-2 bg-white/80 hover:bg-slate-100 disabled:opacity-50 text-slate-700 hover:text-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 transition-colors text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t.refresh}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-600 flex items-center gap-2 font-medium">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side: Tickets List & Filters */}
        <div className="lg:col-span-1 space-y-4">
          {/* Filters Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-3.5 w-3.5 text-slate-600" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-purple-500"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['all', 'open', 'replied', 'closed'].map((status) => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border transition-colors ${
                    statusFilter === status
                      ? 'bg-purple-600/10 border-purple-500/30 text-purple-400'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-700'
                  }`}
                >
                  {statusLabels[status]}
                </button>
              ))}
            </div>
          </div>

          {/* Tickets List */}
          {loading && tickets.length === 0 ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-24 bg-slate-50 animate-pulse rounded-2xl border border-slate-200" />
              ))}
            </div>
          ) : tickets.length === 0 ? (
            <div className="py-16 text-center bg-white/20 border border-slate-200 rounded-2xl">
              <Inbox className="h-8 w-8 text-slate-650 mx-auto mb-2" />
              <p className="text-xs text-slate-700 px-5">{t.noTickets}</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              {tickets.map((tk) => (
                <div
                  key={tk.id}
                  onClick={() => setSelectedTicketId(tk.id)}
                  className={`glass-card rounded-2xl border p-4 cursor-pointer text-left transition-all ${
                    selectedTicketId === tk.id
                      ? 'border-purple-500/50 bg-purple-950/15 shadow-lg'
                      : 'border-slate-200 hover:border-slate-200 hover:bg-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-bold ${statusColors[tk.status]}`}>
                      {statusLabels[tk.status]}
                    </span>
                    <span className="text-[9px] text-slate-600 font-bold tracking-wider uppercase">
                      {categoryLabels[tk.type]}
                    </span>
                  </div>
                  <h3 className="text-xs font-bold text-slate-900 line-clamp-1">{tk.subject}</h3>
                  <p className="text-[10px] text-slate-700 mt-1 truncate">
                    {tk.userEmail || tk.userPhone || 'User'}
                  </p>
                  <div className="flex items-center justify-between text-[9px] text-slate-600 mt-3 pt-2.5 border-t border-slate-200/60">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3 shrink-0" />
                      {formatDateTime(tk.createdAt)}
                    </span>
                    <span className="flex items-center gap-1 font-bold text-purple-400">
                      <MessageSquare className="h-3 w-3 shrink-0" />
                      {formatDigitsByLanguage(tk.replyCount, lang)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-3 py-2 bg-white border border-slate-200 rounded-2xl mt-4">
              <div className="text-xs text-slate-700">
                Page <span className="font-medium">{page}</span> of <span className="font-medium">{totalPages}</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => fetchTickets(page - 1, true, searchQuery, statusFilter)}
                  disabled={page === 1 || loading}
                  className="px-2 py-1 text-[10px] font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {t.previous}
                </button>
                <button
                  onClick={() => fetchTickets(page + 1, true, searchQuery, statusFilter)}
                  disabled={page === totalPages || loading}
                  className="px-2 py-1 text-[10px] font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {t.next}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Message Thread */}
        <div className="lg:col-span-2">
          {selectedTicketId ? (
            <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden flex flex-col h-[70vh]">
              {/* Header info */}
              <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-start justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    {ticketDetail?.subject || '...'}
                  </h2>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[9px] text-slate-600 font-bold uppercase tracking-wider">
                      {ticketDetail ? categoryLabels[ticketDetail.type] : ''}
                    </span>
                    <span className="w-1 h-1 bg-slate-700 rounded-full" />
                    <span className="text-[10px] text-slate-700 font-medium">
                      {t.userLabel}: {ticketDetail?.userEmail || ticketDetail?.userPhone || '—'}
                    </span>
                  </div>
                </div>

                {/* Status Toggle / Controls */}
                {ticketDetail && (
                  <div className="flex items-center gap-2">
                    {ticketDetail.status === 'closed' ? (
                      <button
                        onClick={() => updateTicketStatus('open')}
                        className="flex items-center gap-1 bg-purple-600/10 hover:bg-purple-600/20 text-purple-400 border border-purple-500/25 text-[10px] font-bold px-3 py-1.5 rounded-xl transition-colors"
                      >
                        <Unlock className="h-3 w-3" />
                        {t.markOpen}
                      </button>
                    ) : (
                      <button
                        onClick={() => updateTicketStatus('closed')}
                        className="flex items-center gap-1 bg-red-950/40 hover:bg-red-950/60 text-red-400 border border-red-800/30 text-[10px] font-bold px-3 py-1.5 rounded-xl transition-colors"
                      >
                        <Lock className="h-3 w-3" />
                        {t.markClosed}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {loadingDetail && !ticketDetail ? (
                <div className="flex-1 flex flex-col items-center justify-center space-y-2">
                  <Loader2 className="h-6 w-6 text-purple-500 animate-spin" />
                  <span className="text-[10px] text-slate-600">{t.loadingThread}</span>
                </div>
              ) : ticketDetail ? (
                <>
                  {/* Messages list */}
                  <div
                    ref={threadEndRef}
                    className="flex-1 p-5 overflow-y-auto space-y-4 bg-white/10"
                  >
                    {/* User ticket main description */}
                    <div className="flex gap-3 max-w-[85%] text-left">
                      <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0 border border-blue-500/20">
                        <User className="h-4 w-4 text-blue-400" />
                      </div>
                      <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-none p-3.5">
                        <span className="block text-[9px] font-bold text-slate-600 mb-1">
                          {t.userRole}
                        </span>
                        <p className="text-xs text-slate-700 leading-relaxed break-words whitespace-pre-wrap">
                          {ticketDetail.message}
                        </p>
                        <span className="block text-[8px] text-slate-600 mt-2 font-medium">
                          {formatDateTime(ticketDetail.createdAt)}
                        </span>
                      </div>
                    </div>

                    {/* Chat replies */}
                    {ticketDetail.replies.map((rp) => (
                      <div
                        key={rp.id}
                        className={`flex gap-3 max-w-[85%] text-left ${
                          rp.isAdminReply ? 'ml-auto flex-row-reverse' : ''
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                            rp.isAdminReply
                              ? 'bg-purple-500/10 border-purple-500/20'
                              : 'bg-blue-500/10 border-blue-500/20'
                          }`}
                        >
                          {rp.isAdminReply ? (
                            <HelpCircle className="h-4 w-4 text-purple-400" />
                          ) : (
                            <User className="h-4 w-4 text-blue-400" />
                          )}
                        </div>
                        <div
                          className={`border rounded-2xl p-3.5 ${
                            rp.isAdminReply
                              ? 'bg-purple-600/10 border-purple-500/20 rounded-tr-none'
                              : 'bg-white border-slate-200 rounded-tl-none'
                          }`}
                        >
                          <span className="block text-[9px] font-bold text-slate-600 mb-1">
                            {rp.isAdminReply ? t.adminRole : t.userRole}
                          </span>
                          <p className="text-xs text-slate-700 leading-relaxed break-words whitespace-pre-wrap">
                            {rp.message}
                          </p>
                          <span className="block text-[8px] text-slate-600 mt-2 font-medium">
                            {formatDateTime(rp.createdAt)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Send field */}
                  {ticketDetail.status === 'closed' ? (
                    <div className="p-4 bg-white border-t border-slate-200 text-center">
                      <p className="text-xs text-slate-600 italic">{t.ticketClosedNote}</p>
                    </div>
                  ) : (
                    <div className="p-4 bg-white border-t border-slate-200 flex gap-2">
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={t.replyPlaceholder}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSendReply();
                        }}
                        className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-900 placeholder-slate-650 focus:outline-none focus:border-purple-500"
                      />
                      <button
                        onClick={handleSendReply}
                        disabled={sendingReply || !replyText.trim()}
                        className="p-2.5 bg-purple-650 hover:bg-purple-650 disabled:opacity-50 text-slate-900 rounded-xl transition-all"
                      >
                        {sendingReply ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  )}
                </>
              ) : null}
            </div>
          ) : (
            <div className="glass-card rounded-2xl border border-slate-200 bg-white/10 flex flex-col items-center justify-center p-12 h-[70vh] text-center">
              <MessageSquare className="h-10 w-10 text-slate-700 mb-3" />
              <p className="text-xs text-slate-700 max-w-xs leading-relaxed">
                {t.selectTicketPrompt}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
