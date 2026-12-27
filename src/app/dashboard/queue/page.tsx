'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Users,
  Play,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Clock,
  UserX,
  Volume2,
  RotateCcw,
  Sparkles,
  Loader2,
  Calendar as CalendarIcon,
  PlusCircle,
  Building2,
  FileText,
  Tv,
} from 'lucide-react';
import { useTranslation } from '@/context/LanguageContext';
import { useAssistantDoctor } from '@/context/AssistantDoctorContext';
import { resolvePatientName, formatDigitsByLanguage } from '@/lib/name-helper';

interface QueueItem {
  id: string;
  appointmentId: string;
  tokenNumber: number;
  displaySerial?: number;
  status: 'waiting' | 'in_chamber' | 'completed' | 'skipped' | 'cancelled';
  patientNameEn: string | null;
  patientNameBn: string | null;
  slotTime: string;
  visitType?: string;
}

export default function QueuePage() {
  const router = useRouter();
  const { t: globalT, lang } = useTranslation();
  const t = (key: string, params?: Record<string, string | number>) => {
    if (key.includes('.')) return globalT(key, params);
    return globalT('queue.' + key, params);
  };
  const { selectedDoctorId } = useAssistantDoctor();

  // Helper date function
  const getTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const getTomorrowStr = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const [selectedDate, setSelectedDate] = useState(getTodayStr());
  const [dateMode, setDateMode] = useState<'today' | 'tomorrow' | 'custom'>('today');

  const [tokens, setTokens] = useState<QueueItem[]>([]);
  const [chamberId, setChamberId] = useState<string | null>(null);
  const [chambersList, setChambersList] = useState<Array<{ id: string; name: string; address: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'waiting' | 'skipped' | 'completed'>('waiting');
  const [delayMinutes, setDelayMinutes] = useState(0);
  const [delayLoading, setDelayLoading] = useState(false);

  const [currentDoctorId, setCurrentDoctorId] = useState<string | null>(null);

  // Walk-in states
  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInType, setWalkInType] = useState('first_visit');
  const [walkInLoading, setWalkInLoading] = useState(false);

  // Fetch Queue Handler
  const fetchQueue = useCallback(async (cId?: string, targetDate?: string, silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const activeChamberId = cId || chamberId;
      const activeDate = targetDate || selectedDate;
      const baseUrl = '/api/dashboard/queue';
      const params = new URLSearchParams();
      if (activeChamberId) params.append('chamberId', activeChamberId);
      if (activeDate) params.append('date', activeDate);
      if (selectedDoctorId) params.append('doctorId', selectedDoctorId);
      params.append('_t', Date.now().toString());

      const res = await fetch(`${baseUrl}?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) {
        if (res.status === 403) {
          router.replace('/dashboard');
          return;
        }
        throw new Error(lang === 'bn' ? 'সিরিয়াল ডাটা লোড করতে সমস্যা হয়েছে' : 'Failed to load queue');
      }
      const data = await res.json();
      setTokens(data.tokens || []);
      if (data.doctorId) setCurrentDoctorId(data.doctorId);
      if (data.chamberId) setChamberId(data.chamberId);
      if (data.chambers) setChambersList(data.chambers);
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : 'Error fetching queue');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [chamberId, selectedDate, selectedDoctorId, lang, router]);

  useEffect(() => {
    fetchQueue(undefined, selectedDate);
  }, [selectedDoctorId, selectedDate, fetchQueue]);

  // Real-time silent poll every 5 seconds for smoother real-time experience
  useEffect(() => {
    if (!chamberId) return;
    const interval = setInterval(() => {
      fetchQueue(chamberId, selectedDate, true);
    }, 5000);

    return () => clearInterval(interval);
  }, [chamberId, selectedDate, fetchQueue]);

  // Quick Date Handlers
  const handleSetToday = () => {
    const today = getTodayStr();
    setDateMode('today');
    setSelectedDate(today);
  };

  const handleSetTomorrow = () => {
    const tomorrow = getTomorrowStr();
    setDateMode('tomorrow');
    setSelectedDate(tomorrow);
  };

  // Walk-in Submission
  async function handleWalkInSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!walkInName.trim() || !walkInPhone.trim() || !chamberId) {
      setError(lang === 'bn' ? 'রোগীর নাম, ফোন নম্বর এবং চেম্বার নির্বাচন আবশ্যক' : 'Patient name, phone, and chamber are required');
      return;
    }
    setWalkInLoading(true);
    setError(null);
    try {
      const now = new Date();
      const hStr = String(now.getHours()).padStart(2, '0');
      const mStr = String(now.getMinutes()).padStart(2, '0');
      const timePart = selectedDate === getTodayStr() 
        ? `${hStr}:${mStr}:00`
        : '12:00:00';
      const slotTimeIso = `${selectedDate}T${timePart}`;
      const res = await fetch('/api/dashboard/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientName: walkInName.trim(),
          patientPhone: formatDigitsByLanguage(walkInPhone.trim(), 'en'),
          chamberId: chamberId,
          slotTime: slotTimeIso,
          appointmentType: walkInType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || (lang === 'bn' ? 'রোগী যোগ করতে সমস্যা হয়েছে' : 'Failed to add walk-in patient'));
      
      setWalkInName('');
      setWalkInPhone('');
      setShowWalkInModal(false);
      setSuccess(lang === 'bn' ? 'সরাসরি আসা রোগী সফলভাবে যুক্ত হয়েছে!' : 'Walk-in patient added successfully!');
      fetchQueue(chamberId, selectedDate);
      setTimeout(() => setSuccess(null), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error adding walk-in patient');
    } finally {
      setWalkInLoading(false);
    }
  }

  // Declare Delay
  async function handleDeclareDelay(mins: number) {
    if (!chamberId) return;
    setDelayLoading(true);
    try {
      const res = await fetch('/api/dashboard/queue/delay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chamberId,
          date: selectedDate,
          delayMinutes: mins,
        })
      });
      if (!res.ok) throw new Error('Failed to update delay');
      setSuccess(lang === 'en' 
        ? `Declared ${mins} mins delay successfully.` 
        : `সফলভাবে ${formatDigitsByLanguage(mins, 'bn')} মিনিট বিলম্ব ঘোষণা করা হয়েছে।`);
      setTimeout(() => setSuccess(null), 3000);
      setDelayMinutes(mins);
    } catch {
      setError(lang === 'en' ? 'Error declaring delay' : 'বিলম্ব ঘোষণা করতে সমস্যা হয়েছে');
    } finally {
      setDelayLoading(false);
    }
  }

  // Queue Action Handler (Start, Complete, Skip, Recall)
  async function handleAction(action: 'start' | 'complete' | 'skip' | 'recall', tokenId: string) {
    if (!chamberId) return;
    setActionLoadingId(tokenId);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch('/api/dashboard/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, tokenId, chamberId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('errorAction'));
      
      setSuccess(t('successAction'));
      fetchQueue(chamberId, selectedDate);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errorAction'));
    } finally {
      setActionLoadingId(null);
    }
  }

  /**
   * Parse slot time safely (avoids 06:00 AM bug when time is 5:00 PM)
   */
  function formatTime(isoString: string) {
    if (!isoString) return '—';
    try {
      const timePart = isoString.includes('T') ? isoString.split('T')[1].replace('Z', '') : isoString;
      const [hStr, mStr] = timePart.split(':');
      let hours = parseInt(hStr, 10);
      const minutes = mStr || '00';
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
      const formatted = `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
      return formatDigitsByLanguage(formatted, lang);
    } catch {
      return isoString;
    }
  }

  // Segment tokens
  const currentServing = tokens.find((tok) => tok.status === 'in_chamber');
  const waitingList = tokens.filter((tok) => tok.status === 'waiting');
  const skippedList = tokens.filter((tok) => tok.status === 'skipped');
  const completedList = tokens.filter((tok) => tok.status === 'completed');

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Volume2 className="h-5 w-5 text-blue-600 animate-pulse" />
            {t('title')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-1">
            {t('subtitle')}
          </p>
        </div>

        <div className="flex flex-col items-start sm:items-end gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            {chambersList.length > 0 && (
              <select
                value={chamberId || ''}
                onChange={(e) => {
                  const selectedId = e.target.value;
                  setChamberId(selectedId);
                  fetchQueue(selectedId, selectedDate);
                }}
                className="bg-white border border-slate-200 text-slate-800 text-xs font-bold px-3 py-2 rounded-xl shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500 h-[38px] cursor-pointer hover:bg-slate-50 transition-colors"
              >
                {chambersList.map((c) => (
                  <option key={c.id} value={c.id}>
                    🏛️ {c.name}
                  </option>
                ))}
              </select>
            )}

            {currentDoctorId && (
              <a
                href={`/portal/display/${currentDoctorId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-500 text-white px-3.5 py-2 rounded-xl transition-all text-xs font-bold shadow-md shadow-purple-500/15 h-[38px]"
                title={lang === 'bn' ? 'স্মার্ট টিভি বা বড় স্ক্রিনে লাইভ সিরিয়াল দেখান' : 'Open live queue board on TV/Monitor'}
              >
                <Tv className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'টিভি স্ক্রিন' : 'TV Screen'}</span>
              </a>
            )}

            {chamberId && (
              <button
                onClick={() => setShowWalkInModal(true)}
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white px-3.5 py-2 rounded-xl transition-all text-xs font-bold shadow-md shadow-blue-500/15 h-[38px]"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'রোগী যোগ' : 'Add Walk-In'}</span>
              </button>
            )}

            <button
              onClick={() => fetchQueue(chamberId || undefined, selectedDate)}
              disabled={loading}
              className="w-fit flex items-center space-x-1.5 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 hover:text-slate-900 px-3 py-2 rounded-xl border border-slate-200 transition-colors text-xs font-semibold h-[38px] shadow-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-blue-600 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{t('refreshBtn')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Date & Delay Control Bar */}
      <div className="glass-card rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Quick Date Pills & Calendar Selector */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
            <CalendarIcon className="h-3.5 w-3.5 text-blue-600" />
            {lang === 'bn' ? 'সিরিয়াল তারিখ:' : 'Queue Date:'}
          </span>
          <button
            onClick={handleSetToday}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              dateMode === 'today'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            📅 {lang === 'bn' ? 'আজকের সিরিয়াল (Today)' : 'Today'}
          </button>
          <button
            onClick={handleSetTomorrow}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              dateMode === 'tomorrow'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            🌅 {lang === 'bn' ? 'আগামীকাল (Tomorrow)' : 'Tomorrow'}
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setDateMode('custom');
            }}
            className="px-3 py-1.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Delay Declaration Bar */}
        {chamberId && (
          <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-xl border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-700 px-1.5">
              {lang === 'en' ? 'Delay:' : 'বিলম্ব:'}
            </span>
            {[0, 15, 30, 45, 60].map((mins) => (
              <button
                key={mins}
                disabled={delayLoading}
                onClick={() => handleDeclareDelay(mins)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  delayMinutes === mins
                    ? 'bg-red-50 text-red-600 border border-red-200'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {mins === 0
                  ? (lang === 'en' ? 'None' : 'নেই')
                  : `+${formatDigitsByLanguage(mins, lang)}${lang === 'en' ? 'm' : 'মি'}`}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Notifications */}
      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs sm:text-sm text-red-600 flex items-start space-x-2 animate-shake">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs sm:text-sm text-emerald-600 flex items-start space-x-2">
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {/* ── Active Serving Section (Highlight Box) ── */}
      <div className="relative overflow-hidden rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/80 to-white backdrop-blur-xl p-5 sm:p-6 shadow-lg shadow-blue-100/40">
        <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-blue-100/50 blur-[50px] pointer-events-none" />

        <div className="flex items-center justify-between mb-4">
          <span className="inline-flex items-center space-x-1.5 bg-blue-100 border border-blue-300 text-blue-800 text-[10px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full">
            <Sparkles className="h-3 w-3 text-blue-600" />
            <span>{t('nowServing')}</span>
          </span>
          <span className="text-xs font-bold text-slate-700">
            📅 {selectedDate === getTodayStr() ? (lang === 'bn' ? 'আজকের কিউ' : 'Today') : selectedDate}
          </span>
        </div>

        {currentServing ? (
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div className="flex items-start space-x-4">
              {/* Giant Active Token Code */}
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-blue-600 text-white flex flex-col items-center justify-center shadow-lg shadow-blue-500/25 shrink-0">
                <span className="text-[9px] font-bold uppercase tracking-widest leading-none text-blue-100 mb-0.5">
                  {t('token')}
                </span>
                <span className="text-2xl sm:text-3xl font-extrabold leading-none">
                  #{formatDigitsByLanguage(currentServing.displaySerial || currentServing.tokenNumber, lang)}
                </span>
              </div>

              {/* Patient info */}
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  {resolvePatientName(currentServing.patientNameEn, currentServing.patientNameBn, lang)}
                </h2>
                <div className="flex items-center gap-3 text-xs text-slate-700 mt-1.5 flex-wrap">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-blue-600" />
                    <span>{formatTime(currentServing.slotTime)}</span>
                  </span>
                  {currentServing.visitType && (
                    <span className="bg-blue-100/80 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded-md">
                      {currentServing.visitType === 'follow_up' ? (lang === 'bn' ? 'ফলো-আপ' : 'Follow Up') : (lang === 'bn' ? 'প্রথম সাক্ষাৎকার' : 'First Visit')}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Serving Action Controls */}
            <div className="flex flex-col sm:flex-row gap-2">
              <Link
                href={`/dashboard/prescriptions/${currentServing.appointmentId}`}
                className="flex items-center justify-center space-x-2 border border-blue-200 hover:border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold px-4 py-2.5 rounded-xl transition-all text-xs shadow-xs"
              >
                <FileText className="h-4 w-4 text-blue-600" />
                <span>{lang === 'bn' ? 'প্রেসক্রিপশন লিখুন' : 'Write Prescription'}</span>
              </Link>
              <button
                onClick={() => handleAction('skip', currentServing.id)}
                disabled={actionLoadingId !== null}
                className="flex items-center justify-center space-x-2 border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold px-4 py-2.5 rounded-xl transition-all text-xs shadow-xs"
              >
                {actionLoadingId === currentServing.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <UserX className="h-4 w-4 text-slate-600" />
                    <span>{t('skipBtn')}</span>
                  </>
                )}
              </button>
              <button
                onClick={() => handleAction('complete', currentServing.id)}
                disabled={actionLoadingId !== null}
                className="flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-500 text-white font-bold px-5 py-2.5 rounded-xl transition-all shadow-lg shadow-blue-500/25 text-xs"
              >
                {actionLoadingId === currentServing.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{t('completeBtn')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center bg-white/80 rounded-xl border border-blue-100">
            <Users className="h-8 w-8 text-blue-400 mx-auto mb-2" />
            <p className="text-xs sm:text-sm text-slate-700 font-medium">
              {lang === 'bn' ? 'বর্তমানে চেম্বারে কোনো রোগী নেই' : t('noActive')}
            </p>
          </div>
        )}
      </div>

      {/* ── Tabs selector ── */}
      <div className="flex bg-slate-50 p-1 rounded-xl border border-slate-200">
        {[
          { key: 'waiting' as const, label: `${t('waitingTab')} (${formatDigitsByLanguage(waitingList.length, lang)})` },
          { key: 'skipped' as const, label: `${t('skippedTab')} (${formatDigitsByLanguage(skippedList.length, lang)})` },
          { key: 'completed' as const, label: `${t('completedTab')} (${formatDigitsByLanguage(completedList.length, lang)})` },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 text-center py-2.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === tab.key
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Active Lists Content ── */}
      <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        {loading && tokens.length === 0 ? (
          <div className="py-16 text-center animate-pulse">
            <Loader2 className="h-8 w-8 text-blue-600 animate-spin mx-auto mb-2" />
            <p className="text-xs text-slate-600 font-medium">Loading live queue...</p>
          </div>
        ) : (
          <>
            {/* 1. Waiting List Tab */}
            {activeTab === 'waiting' && (
              waitingList.length === 0 ? (
                <div className="py-16 text-center">
                  <CheckCircle2 className="h-8 w-8 text-slate-400 mx-auto mb-3" />
                  <p className="text-xs sm:text-sm text-slate-700 font-medium">{t('noWaiting')}</p>
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {waitingList.map((tok, idx) => {
                    return (
                      <div key={tok.id} className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors">
                        <div className="flex items-center space-x-3 min-w-0">
                          <div className="flex flex-col items-center shrink-0">
                            <span className="inline-flex items-center justify-center min-w-[34px] h-8 px-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 font-extrabold text-xs">
                              #{formatDigitsByLanguage(tok.displaySerial || tok.tokenNumber, lang)}
                            </span>
                            <span className="text-[9px] font-bold text-slate-600 mt-0.5">
                              {lang === 'bn' ? `অবস্থান ${formatDigitsByLanguage(idx + 1, 'bn')}` : `Pos #${idx + 1}`}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                              {resolvePatientName(tok.patientNameEn, tok.patientNameBn, lang)}
                            </p>
                            <p className="text-[10px] text-slate-600 mt-0.5 flex items-center space-x-1 font-medium">
                              <Clock className="h-3 w-3 text-slate-400" />
                              <span>{formatTime(tok.slotTime)}</span>
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleAction('start', tok.id)}
                          disabled={actionLoadingId !== null}
                          className="flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-[11px] font-bold px-3.5 py-2 rounded-xl transition-all shadow-xs"
                        >
                          {actionLoadingId === tok.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5" />
                              <span>{lang === 'bn' ? 'রোগী দেখুন' : 'Start Serial'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {/* 2. Skipped List Tab */}
            {activeTab === 'skipped' && (
              skippedList.length === 0 ? (
                <div className="py-16 text-center">
                  <UserX className="h-8 w-8 text-slate-400 mx-auto mb-3" />
                  <p className="text-xs sm:text-sm text-slate-700 font-medium">{t('noSkipped')}</p>
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {skippedList.map((tok) => (
                    <div key={tok.id} className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors">
                      <div className="flex items-center space-x-3 min-w-0">
                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 font-extrabold text-xs shrink-0">
                          #{formatDigitsByLanguage(tok.displaySerial || tok.tokenNumber, lang)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                            {resolvePatientName(tok.patientNameEn, tok.patientNameBn, lang)}
                          </p>
                          <p className="text-[10px] text-slate-600 mt-0.5 flex items-center space-x-1 font-medium">
                            <Clock className="h-3 w-3 text-slate-400" />
                            <span>{formatTime(tok.slotTime)}</span>
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => handleAction('recall', tok.id)}
                        disabled={actionLoadingId !== null}
                        className="flex items-center space-x-1.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-[11px] font-bold px-3.5 py-2 rounded-xl transition-all shadow-xs"
                      >
                        {actionLoadingId === tok.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <>
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>{t('recallBtn')}</span>
                          </>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* 3. Completed List Tab */}
            {activeTab === 'completed' && (
              completedList.length === 0 ? (
                <div className="py-16 text-center">
                  <CheckCircle2 className="h-8 w-8 text-slate-400 mx-auto mb-3" />
                  <p className="text-xs sm:text-sm text-slate-700 font-medium">{t('noCompleted')}</p>
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {completedList.map((tok) => (
                    <div key={tok.id} className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors">
                      <div className="flex items-center space-x-3 min-w-0">
                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold text-xs shrink-0">
                          #{formatDigitsByLanguage(tok.displaySerial || tok.tokenNumber, lang)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-slate-700 line-through truncate">
                            {resolvePatientName(tok.patientNameEn, tok.patientNameBn, lang)}
                          </p>
                          <p className="text-[10px] text-slate-500 mt-0.5 flex items-center space-x-1">
                            <Clock className="h-3 w-3 text-slate-400" />
                            <span>{formatTime(tok.slotTime)}</span>
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] bg-emerald-50 text-emerald-700 font-extrabold px-2.5 py-1 rounded-full border border-emerald-200">
                        {t('completed')}
                      </span>
                    </div>
                  ))}
                </div>
              )
            )}
          </>
        )}
      </div>

      {/* Walk-in patient modal */}
      {showWalkInModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 space-y-4 shadow-2xl relative animate-scale-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                {lang === 'bn' ? 'সরাসরি আসা রোগী যুক্ত করুন' : t('addWalkInTitle')}
              </h2>
              <button
                onClick={() => setShowWalkInModal(false)}
                className="p-1 text-slate-400 hover:text-slate-900 rounded-lg text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleWalkInSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-900">
                  {lang === 'bn' ? 'রোগীর নাম' : t('walkInNameLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: মোহাম্মদ আলী' : t('walkInNamePlaceholder')}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-900">
                  {lang === 'bn' ? 'মোবাইল নম্বর' : t('walkInPhoneLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: ০১৭১২৩৪৫৬৭৮' : t('walkInPhonePlaceholder')}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-900">
                  {lang === 'bn' ? 'ভিজিট টাইপ' : t('walkInTypeLabel')}
                </label>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setWalkInType('first_visit')}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                      walkInType === 'first_visit'
                        ? 'bg-blue-50 border-blue-300 text-blue-700 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {lang === 'bn' ? 'প্রথম সাক্ষাৎকার' : t('walkInFirstVisit')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWalkInType('follow_up')}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                      walkInType === 'follow_up'
                        ? 'bg-blue-50 border-blue-300 text-blue-700 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {lang === 'bn' ? 'ফলো-আপ' : t('walkInFollowUp')}
                  </button>
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowWalkInModal(false)}
                  className="flex-1 py-2.5 bg-slate-100 border border-slate-200 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-all"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={walkInLoading}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition-all disabled:opacity-50 shadow-md shadow-blue-500/20"
                >
                  {walkInLoading ? (lang === 'bn' ? 'যুক্ত হচ্ছে...' : 'Adding...') : (lang === 'bn' ? 'সিরিয়াল যুক্ত করুন' : 'Add to Queue')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
