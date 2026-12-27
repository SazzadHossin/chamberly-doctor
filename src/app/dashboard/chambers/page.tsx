'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Building2,
  Clock,
  MapPin,
  RefreshCw,
  AlertCircle,
  Star,
  ChevronDown,
  ChevronUp,
  Users,
  Plus,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  Loader2,
  Calendar,
  CalendarOff,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslation } from '@/context/LanguageContext';
import { useAssistantDoctor } from '@/context/AssistantDoctorContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';
import { fetchAuthPayload, AuthPayload } from '@/lib/auth-client';


interface Schedule {
  id?: string;
  day: number;
  startTime: string;
  endTime: string;
  consultationDuration: number;
  bufferTime: number;
}

interface Chamber {
  id: string;
  name: string;
  address: string;
  firstVisitFee: number;
  followUpFee: number;
  isDefault: boolean;
  isActive: boolean;
  totalAppointments: number;
  schedules: Schedule[];
}

interface DayScheduleRow {
  enabled: boolean;
  startTime: string;
  endTime: string;
}

const DEFAULT_DAY_SCHEDULE: DayScheduleRow = {
  enabled: false,
  startTime: '',
  endTime: '',
};

function ChamberModal({
  mode,
  chamber,
  onClose,
  onSaved,
  t,
}: {
  mode: 'add' | 'edit';
  chamber?: Chamber;
  onClose: () => void;
  onSaved: () => void;
  t: any;
}) {
  const [name, setName] = useState(chamber?.name ?? '');
  const [address, setAddress] = useState(chamber?.address ?? '');
  const { lang } = useTranslation();
  const [firstVisitFee, setFirstVisitFee] = useState(chamber?.firstVisitFee ? String(chamber.firstVisitFee) : '');
  const [followUpFee, setFollowUpFee] = useState(chamber?.followUpFee ? String(chamber.followUpFee) : '');
  const [days, setDays] = useState<DayScheduleRow[]>(() => {
    const formatTimeToHHMM = (val: any): string => {
      if (!val) return '';
      if (typeof val === 'string') {
        if (val.includes('T')) {
          const d = new Date(val);
          if (!isNaN(d.getTime())) {
            const h = d.getUTCHours().toString().padStart(2, '0');
            const m = d.getUTCMinutes().toString().padStart(2, '0');
            return `${h}:${m}`;
          }
        }
        if (/^\d{1,2}:\d{2}$/.test(val.trim())) {
          const parts = val.trim().split(':');
          return `${parts[0].padStart(2, '0')}:${parts[1]}`;
        }
      }
      return '';
    };

    const toMins = (time: string) => {
      const [h, m] = (time || '00:00').split(':').map(Number);
      return (h || 0) * 60 + (m || 0);
    };

    const base: DayScheduleRow[] = Array.from({ length: 7 }, () => ({ ...DEFAULT_DAY_SCHEDULE }));
    if (chamber?.schedules) {
      for (const s of chamber.schedules) {
        const start = formatTimeToHHMM(s.startTime);
        const end = formatTimeToHHMM(s.endTime);
        // Skip invalid schedules (bad old data: start === end)
        if (!start || !end || start === end) continue;
        base[s.day] = {
          enabled: true,
          startTime: start,
          endTime: end,
        };
      }
    }
    return base;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  let dayNames = t('chambers.daysFull');
  if (!Array.isArray(dayNames)) {
    dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  }

  function updateDay(idx: number, field: keyof DayScheduleRow, value: string | number | boolean) {
    setDays((prev) => {
      const next = [...prev];
      const updated = { ...next[idx], [field]: value };
      if (field === 'enabled' && value === true) {
        if (!updated.startTime) updated.startTime = '17:00';
        if (!updated.endTime) updated.endTime = '21:00';
      }
      next[idx] = updated;
      return next;
    });
  }

  async function handleSave() {
    if (!name.trim() || !address.trim()) {
      setError('Name and address are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const schedules = days
        .map((d, i) => ({ day: i, ...d }))
        .filter((d) => d.enabled)
        .map(({ day, startTime, endTime }) => ({
          day,
          startTime,
          endTime,
        }));

      if (mode === 'add') {
        const res = await fetch('/api/dashboard/chambers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nameEn: name,
            nameBn: name,
            addressEn: address,
            addressBn: address,
            firstVisitFee: Number(firstVisitFee),
            followUpFee: Number(followUpFee),
            schedules,
          }),
        });
        if (!res.ok) {
          const d = await res.json();
          throw new Error(d.error || 'Failed to create chamber');
        }
      } else {
        if (!chamber?.id) throw new Error('Missing chamber ID');
        // Update chamber info
        const res = await fetch(`/api/dashboard/chambers/${chamber.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nameEn: name,
            nameBn: name,
            addressEn: address,
            addressBn: address,
            firstVisitFee: Number(firstVisitFee),
            followUpFee: Number(followUpFee)
          }),
        });
        if (!res.ok) {
          const d = await res.json();
          throw new Error(d.error || 'Failed to update chamber');
        }
        // Update schedules
        const schedRes = await fetch(`/api/dashboard/chambers/${chamber.id}/schedules`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ schedules }),
        });
        if (!schedRes.ok) {
          const d = await schedRes.json();
          throw new Error(d.error || 'Failed to update schedules');
        }
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('chambers.error'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-white shadow-sm backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-2xl my-8">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-blue-600" />
            {mode === 'add' ? (t('chambers.addChamber') || 'Add Chamber') : 'Edit Chamber'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="px-6 py-5 space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Basic Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-900 mb-1.5">{t('chambers.name') === 'chambers.name' ? 'Chamber Name' : t('chambers.name')}</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Dhanmondi Chamber"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-900 mb-1.5">{t('chambers.address') === 'chambers.address' ? 'Address' : t('chambers.address')}</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. House 12, Road 5, Dhanmondi, Dhaka"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-900 mb-1.5">{t('chambers.firstVisitFee')}</label>
              <input
                type="text"
                inputMode="numeric"
                value={formatDigitsByLanguage(firstVisitFee, lang)}
                onChange={(e) => {
                  const cleanVal = e.target.value.replace(/[^0-9০-৯]/g, '');
                  setFirstVisitFee(formatDigitsByLanguage(cleanVal, 'en'));
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-900 mb-1.5">{t('chambers.followUpFee')}</label>
              <input
                type="text"
                inputMode="numeric"
                value={formatDigitsByLanguage(followUpFee, lang)}
                onChange={(e) => {
                  const cleanVal = e.target.value.replace(/[^0-9০-৯]/g, '');
                  setFollowUpFee(formatDigitsByLanguage(cleanVal, 'en'));
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
          </div>

          {/* Working Days */}
          <div>
            <label className="block text-xs font-bold text-slate-900 mb-1">{t('chambers.workingDays') === 'chambers.workingDays' ? 'Working Days & Hours' : t('chambers.workingDays')}</label>
            <p className="text-[11px] text-slate-500 font-medium mb-3">
              {lang === 'bn' 
                ? 'নোট: একই দিনে শেষ সময় অবশ্যই শুরু সময়ের পরে হতে হবে (রাত ১১:৫৯ পর্যন্ত)। রাত ১২টার পরের শিডিউল হলে তা পরবর্তী দিনের ঘরে দিন।' 
                : 'Note: End time must be after Start time on the same day (up to 11:59 PM). For shifts past midnight, please add it under the next day.'}
            </p>
            <div className="space-y-2">
              {days.map((d, i) => (
                <div key={i} className={`rounded-xl border transition-colors ${d.enabled ? 'border-blue-200 bg-blue-50' : 'border-slate-200 bg-slate-50'}`}>
                  <div className="flex items-center gap-3 px-3 py-2.5">
                    {/* Toggle */}
                    <button
                      type="button"
                      onClick={() => updateDay(i, 'enabled', !d.enabled)}
                      className={`w-9 h-5 rounded-full transition-colors shrink-0 ${d.enabled ? 'bg-blue-600' : 'bg-slate-300'}`}
                    >
                      <span className={`block w-4 h-4 bg-white rounded-full shadow transition-transform mx-0.5 ${d.enabled ? 'translate-x-4' : 'translate-x-0'}`} />
                    </button>
                    <span className={`text-xs font-bold w-24 shrink-0 ${d.enabled ? 'text-slate-900' : 'text-slate-600'}`}>
                      {dayNames[i]}
                    </span>

                    {d.enabled && (
                      <div className="flex flex-wrap gap-2 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-900 font-medium">{t('chambers.startTime') === 'chambers.startTime' ? 'Start Time' : t('chambers.startTime')}</span>
                          <input
                            type="time"
                            value={d.startTime}
                            onChange={(e) => updateDay(i, 'startTime', e.target.value)}
                            className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                          />
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-900 font-medium">{t('chambers.endTime') === 'chambers.endTime' ? 'End Time' : t('chambers.endTime')}</span>
                          <input
                            type="time"
                            value={d.endTime}
                            onChange={(e) => updateDay(i, 'endTime', e.target.value)}
                            className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200">
          <button
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold bg-white text-slate-700 hover:text-slate-900 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            {t('common.cancel')}
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition-colors shadow-lg shadow-blue-500/20 flex justify-center items-center gap-2"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? t('common.loading') : t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
}

function DeleteConfirmModal({
  chamber,
  onClose,
  onDeleted,
  t,
}: {
  chamber: Chamber;
  onClose: () => void;
  onDeleted: () => void;
  t: any;
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/dashboard/chambers/${chamber.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to delete');
      }
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('chambers.error'));
      setDeleting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white shadow-sm backdrop-blur-sm p-4">
      <div className="w-full max-w-sm bg-white border border-red-200 rounded-2xl shadow-2xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Trash2 className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">{t('chambers.deleteTitle')}</h3>
            <p className="text-xs text-slate-700 mt-1">{t('chambers.deleteDesc')}</p>
            <p className="text-xs font-bold text-red-600 mt-2">&ldquo;{chamber.name}&rdquo;</p>
          </div>
        </div>
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600">
            {error}
          </div>
        )}
        <div className="flex gap-3 pt-1">
          <button
            onClick={onClose}
            disabled={deleting}
            className="flex-1 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors disabled:opacity-50"
          >
            {t('common.cancel')}
          </button>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-xl transition-colors shadow-lg shadow-red-500/20"
          >
            {deleting ? t('chambers.deleting') : t('chambers.confirmDelete')}
          </button>
        </div>
      </div>
    </div>
  );
}

function LeavesModal({
  chamber,
  onClose,
  t,
}: {
  chamber: Chamber;
  onClose: () => void;
  t: any;
}) {
  const { lang } = useTranslation();
  const safeT = (key: string, fallback: string) => {
    const val = t(key);
    return typeof val === 'string' && (val === key || val.includes('.')) ? fallback : val;
  };

  const [leaves, setLeaves] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dateParam, setDateParam] = useState('');
  const [adding, setAdding] = useState(false);

  // Conflict modal state
  const [conflictData, setConflictData] = useState<{
    message: string;
    conflicts: { id: string; patientName: string; slotTime: string; tokenNumber: number | null }[];
    pendingBody: object;
  } | null>(null);
  const [conflictAction, setConflictAction] = useState(false);

  const fetchLeaves = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/dashboard/leaves?chamberId=${chamber.id}`);
      if (!res.ok) throw new Error('Failed to load leaves');
      const data = await res.json();
      setLeaves(data.leaves);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error loading leaves');
    } finally {
      setLoading(false);
    }
  }, [chamber.id]);

  useEffect(() => {
    fetchLeaves();
  }, [fetchLeaves]);

  async function handleAddLeave(policy?: 'force_cancel' | 'notify') {
    setError(null);
    if (!dateParam) {
      setError('Please select a date.');
      return;
    }
    setAdding(true);
    try {
      const body: Record<string, unknown> = {
        chamberId: chamber.id,
        type: 'specific_date',
        dayOrDate: dateParam,
        ...(policy ? { policy } : {}),
      };
      const res = await fetch('/api/dashboard/leaves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const d = await res.json();
      if (res.status === 409 && d.error === 'LEAVE_CONFLICT') {
        setConflictData({ message: d.message, conflicts: d.conflicts, pendingBody: body });
        return;
      }
      if (!res.ok) throw new Error(d.error || 'Failed to add leave');
      setConflictData(null);
      setDateParam('');
      await fetchLeaves();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setAdding(false);
    }
  }

  async function handleResolveConflict(force: boolean) {
    setConflictAction(true);
    await handleAddLeave(force ? 'force_cancel' : 'notify');
    setConflictAction(false);
  }

  async function handleDeleteLeave(id: string) {
    setError(null);
    try {
      const res = await fetch(`/api/dashboard/leaves?id=${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to delete leave');
      }
      await fetchLeaves();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-md p-4 overflow-y-auto custom-scrollbar transition-all duration-300">
      <div className="w-full max-w-[420px] bg-white border border-white/40 rounded-3xl shadow-[0_30px_60px_-15px_rgba(0,0,0,0.3)] my-8 overflow-hidden transform transition-all">
        {/* Modal Header */}
        <div className="relative bg-gradient-to-r from-slate-50 to-white px-6 py-5 border-b border-slate-100">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500" />
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-black text-slate-900 flex items-center gap-2.5 tracking-tight">
              <div className="p-1.5 bg-blue-100/50 rounded-lg text-blue-600">
                <Calendar className="h-4 w-4" />
              </div>
              {safeT('chambers.leavesTitle', 'Manage Emergency Leaves')}
            </h2>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* ── Conflict Modal Overlay ── */}
        {conflictData && (
          <div className="p-6 bg-red-50/50">
            <div className="flex items-start gap-4">
              <div className="p-2 bg-red-100 text-red-600 rounded-2xl shadow-sm shrink-0">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <p className="text-[15px] font-black text-slate-900 tracking-tight">{safeT('chambers.conflictTitle', 'Appointments Conflict!')}</p>
                <p className="text-[13px] text-slate-600 mt-1 leading-relaxed">{safeT('chambers.leavesDesc', 'Taking a leave on this date will force cancel the following appointments for')} <strong className="text-slate-900">{chamber.name}</strong>.</p>
              </div>
            </div>
            
            <div className="mt-5 mb-6 max-h-40 overflow-y-auto space-y-2 custom-scrollbar pr-2">
              {conflictData.conflicts.map((c) => (
                <div key={c.id} className="flex items-center justify-between bg-white border border-red-100 rounded-2xl px-4 py-3 shadow-sm">
                  <div className="flex flex-col">
                    <span className="text-[13px] font-bold text-slate-900">{c.patientName}</span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {formatDigitsByLanguage(new Date(c.slotTime).toLocaleString('en-BD', { dateStyle: 'medium', timeStyle: 'short' }), lang)}
                    </span>
                  </div>
                  {c.tokenNumber && (
                    <div className="px-2.5 py-1 bg-red-50 text-red-600 rounded-lg text-[10px] font-black tracking-widest">
                      #{formatDigitsByLanguage(c.tokenNumber, lang)}
                    </div>
                  )}
                </div>
              ))}
            </div>
            
            <button
              onClick={() => handleResolveConflict(true)}
              disabled={conflictAction}
              className="w-full py-3.5 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-[13px] rounded-2xl shadow-[0_8px_16px_-6px_rgba(225,29,72,0.4)] transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:transform-none flex items-center justify-center gap-2"
            >
              {conflictAction ? <Loader2 className="h-4 w-4 animate-spin" /> : <AlertCircle className="h-4 w-4" />}
              {conflictAction ? safeT('chambers.conflictCancelling', 'Cancelling & Notifying...') : safeT('chambers.conflictCancelBtn', 'Confirm Cancellation & Notify Patients')}
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 space-y-6">
          {error && (
            <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-[13px] text-red-600 flex items-start gap-3 shadow-sm">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span className="font-medium">{error}</span>
            </div>
          )}

          {/* Add Leave Form */}
          <div className="bg-slate-50/50 border border-slate-200/60 rounded-3xl p-5 shadow-sm space-y-5">
            <div className="space-y-2">
              <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest pl-1">
                {safeT('chambers.selectDate', 'Select Date for Leave')}
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Calendar className="h-5 w-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                </div>
                <input
                  type="date"
                  value={dateParam}
                  min={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setDateParam(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-2xl pl-12 pr-4 py-3.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all cursor-pointer shadow-sm"
                />
              </div>
            </div>

            <button
              onClick={() => handleAddLeave()}
              disabled={adding || !dateParam}
              className="w-full flex items-center justify-center gap-2 py-3.5 bg-slate-900 hover:bg-slate-800 text-white text-[13px] font-bold rounded-2xl shadow-[0_8px_16px_-6px_rgba(0,0,0,0.3)] transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-40 disabled:hover:bg-slate-900 disabled:transform-none"
            >
              {adding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {safeT('chambers.addLeaveBtn', 'Confirm Emergency Leave')}
            </button>
          </div>

          {/* Active Leaves List */}
          <div className="space-y-3 pt-2">
            <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest pl-1">
              {safeT('chambers.activeLeaves', 'Upcoming Leaves')}
            </h3>

            {loading ? (
              <div className="flex flex-col items-center justify-center gap-3 py-10">
                <Loader2 className="h-6 w-6 text-blue-500 animate-spin" />
                <span className="text-[13px] font-medium text-slate-500">Loading schedules...</span>
              </div>
            ) : leaves.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 px-4 bg-slate-50/50 border border-slate-200 border-dashed rounded-3xl">
                <div className="h-12 w-12 bg-white rounded-2xl shadow-sm border border-slate-100 flex items-center justify-center mb-3">
                  <Calendar className="h-6 w-6 text-slate-300" />
                </div>
                <p className="text-[13px] text-slate-500 font-bold text-center">No upcoming leaves scheduled.</p>
                <p className="text-[11px] text-slate-400 text-center mt-1">Your schedule is fully active.</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[260px] overflow-y-auto pr-2 custom-scrollbar">
                {leaves.map((l) => (
                  <div
                    key={l.id}
                    className="group flex items-center justify-between bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-3.5 shadow-sm hover:shadow-md transition-all duration-300"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-rose-50 to-red-50 text-red-600 flex items-center justify-center font-bold shadow-inner border border-red-100">
                        <Calendar className="h-5 w-5" />
                      </div>
                      <div>
                        <span className="block font-black text-slate-900 text-sm tracking-tight">
                          {new Date(l.dayOrDate).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                        <span className="block text-[10px] font-bold text-rose-500 uppercase tracking-widest mt-0.5">
                          Emergency Leave
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteLeave(l.id)}
                      title="Cancel Leave"
                      className="p-2.5 bg-slate-50 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-xl transition-all duration-200 opacity-0 group-hover:opacity-100 focus:opacity-100 transform scale-95 group-hover:scale-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex justify-end px-6 py-4 bg-slate-50/80 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-6 py-2.5 text-[13px] font-bold text-slate-600 hover:text-slate-900 bg-white rounded-xl border border-slate-200 hover:border-slate-300 shadow-sm transition-all hover:bg-slate-50"
          >
            {safeT('common.close', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ChambersPage() {
  const router = useRouter();
  const { t, lang } = useTranslation();
  const { selectedDoctorId } = useAssistantDoctor();

  const [currentUser, setCurrentUser] = useState<AuthPayload | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [chambers, setChambers] = useState<Chamber[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [limitInfo, setLimitInfo] = useState<{ current: number; max: number; isUnlimited: boolean } | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingChamber, setEditingChamber] = useState<Chamber | null>(null);
  const [deletingChamber, setDeletingChamber] = useState<Chamber | null>(null);
  const [leavesChamber, setLeavesChamber] = useState<Chamber | null>(null);

  const fetchChambers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/dashboard/chambers${selectedDoctorId ? '?doctorId=' + selectedDoctorId : ''}`);
      if (!res.ok) throw new Error('Failed to load chambers');
      const data = await res.json();
      const mapped = data.chambers.map((ch: any) => ({
        ...ch,
        name: lang === 'bn' ? (ch.nameBn || ch.nameEn) : (ch.nameEn || ch.nameBn),
        address: lang === 'bn' ? (ch.addressBn || ch.addressEn) : (ch.addressEn || ch.addressBn),
      }));
      setChambers(mapped);
      if (data.limitInfo) setLimitInfo(data.limitInfo);
      const defaultChamber = mapped.find((c: Chamber) => c.isDefault);
      if (defaultChamber && !expandedId) setExpandedId(defaultChamber.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, selectedDoctorId]);

  useEffect(() => {
    fetchAuthPayload().then(async (user) => {
      if (!user) {
        router.replace('/login');
        return;
      }
      if (user.role === 'assistant') {
        try {
          const res = await fetch('/api/dashboard/assistants/me/permissions');
          const data = await res.json();
          if (!data.permissions?.can_edit_chamber) {
            router.replace('/dashboard');
            return;
          }
        } catch {
          router.replace('/dashboard');
          return;
        }
      }
      setCurrentUser(user);
      setAuthChecking(false);
      fetchChambers();
    });
  }, [router, fetchChambers]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function handleSetDefault(chamberId: string) {
    try {
      await fetch(`/api/dashboard/chambers/${chamberId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isDefault: true }),
      });
      await fetchChambers();
    } catch {
      setError(t('common.error'));
    }
  }

  function formatTime(time: string) {
    const [h, m] = time.split(':').map(Number);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 || 12;
    const formatted = `${hour12}:${String(m).padStart(2, '0')} ${ampm}`;
    return formatDigitsByLanguage(formatted, lang);
  }

  if (authChecking) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  const isDoctor = currentUser?.role === 'doctor';

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-[100] flex items-center gap-2 bg-emerald-900/90 border border-emerald-700 text-emerald-200 text-xs font-semibold px-4 py-3 rounded-xl shadow-xl animate-in slide-in-from-top-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Modals */}
      {showAddModal && (
        <ChamberModal
          mode="add"
          t={t}
          onClose={() => setShowAddModal(false)}
          onSaved={async () => {
            setShowAddModal(false);
            await fetchChambers();
            showToast(t('chambers.successSave'));
          }}
        />
      )}
      {editingChamber && (
        <ChamberModal
          mode="edit"
          chamber={editingChamber}
          t={t}
          onClose={() => setEditingChamber(null)}
          onSaved={async () => {
            setEditingChamber(null);
            await fetchChambers();
            showToast(t('chambers.successSave'));
          }}
        />
      )}
      {deletingChamber && (
        <DeleteConfirmModal
          chamber={deletingChamber}
          t={t}
          onClose={() => setDeletingChamber(null)}
          onDeleted={async () => {
            setDeletingChamber(null);
            await fetchChambers();
            showToast(t('chambers.successDelete'));
          }}
        />
      )}
      {leavesChamber && (
        <LeavesModal
          chamber={leavesChamber}
          t={t}
          onClose={() => setLeavesChamber(null)}
        />
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
            <Building2 className="h-5 w-5 text-blue-600" />
            {t('chambers.title')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-1">{t('chambers.subtitle')}</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchChambers}
            disabled={loading}
            className="w-fit flex items-center space-x-2 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 hover:text-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 transition-colors text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('chambers.refresh')}</span>
          </button>
          {/* Add Chamber button — disabled at limit */}
          {limitInfo && !limitInfo.isUnlimited && limitInfo.current >= limitInfo.max ? (
            <div className="relative group">
              <button
                disabled
                className="flex items-center gap-2 bg-slate-100 text-slate-600 px-4 py-2.5 rounded-xl text-xs font-bold cursor-not-allowed opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t('chambers.addChamber')}</span>
              </button>
              <div className="absolute bottom-full mb-2 right-0 hidden group-hover:flex bg-white border border-slate-200 text-xs text-slate-900 px-3 py-2 rounded-xl shadow-xl w-56 z-50">
                Limit reached ({limitInfo.max} chambers). Contact admin to upgrade your plan.
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl transition-colors text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t('chambers.addChamber')}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && chambers.length === 0 ? (
        <div className="space-y-4">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="h-40 rounded-2xl bg-slate-50 border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : chambers.length === 0 ? (
        <div className="py-16 text-center">
            <Building2 className="h-8 w-8 text-slate-600 mx-auto mb-2" />
            <p className="text-xs sm:text-sm text-slate-700 font-medium mb-4">{t('chambers.noChambers')}</p>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-5 py-2.5 rounded-xl transition-colors text-xs font-bold"
          >
            <Plus className="h-3.5 w-3.5" />
            {t('chambers.addChamber')}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {chambers.map((ch) => {
            const isExpanded = expandedId === ch.id;

            return (
              <div
                key={ch.id}
                className={`glass-card rounded-2xl border transition-colors ${
                  ch.isDefault ? 'border-blue-500/30' : 'border-slate-200'
                }`}
              >
                {/* Chamber Header */}
                <div className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-sm sm:text-base font-extrabold text-slate-900">{ch.name}</h2>
                          {ch.isDefault && (
                            <span className="text-[10px] bg-blue-50 text-blue-600 border border-blue-200 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                              <Star className="h-3 w-3 fill-blue-600 text-blue-600" />
                              {t('chambers.default')}
                            </span>
                          )}
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${ch.isActive ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-slate-100 text-slate-700 border-slate-300'}`}>
                            {ch.isActive ? t('chambers.active') : t('chambers.inactive')}
                          </span>
                      </div>
                      
                      <div className="flex items-center gap-1.5 mt-2">
                        <button onClick={() => setEditingChamber(ch)} className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors" title={t('chambers.edit')}>
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {isDoctor && (
                          <button onClick={() => setDeletingChamber(ch)} className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title={t('chambers.delete')}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {isDoctor && !ch.isDefault && (
                          <button onClick={() => handleSetDefault(ch.id)} className="p-1.5 text-slate-600 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors" title={t('chambers.setDefault')}>
                            <Star className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button onClick={() => setLeavesChamber(ch)} className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title={t('chambers.leavesTitle')}>
                          <CalendarOff className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      
                      <p className="text-xs text-slate-700 flex items-center gap-1 mt-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                        <span>{ch.address}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : ch.id)}
                        className="p-2 rounded-xl border border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                      >
                        {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Fee + Stats Row */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
                      <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 flex flex-col items-center justify-center text-center">
                        <span className="text-[9px] font-bold text-slate-700 uppercase tracking-wider block">{t('chambers.firstVisitFee')}</span>
                        <span className="text-xl font-extrabold text-emerald-600 mt-1">৳{formatDigitsByLanguage(ch.firstVisitFee, lang)}</span>
                      </div>
                      <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 flex flex-col items-center justify-center text-center">
                        <span className="text-[9px] font-bold text-slate-700 uppercase tracking-wider block">{t('chambers.followUpFee')}</span>
                        <span className="text-xl font-extrabold text-slate-900 mt-1">৳{formatDigitsByLanguage(ch.followUpFee, lang)}</span>
                      </div>
                      <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 flex flex-col items-center justify-center text-center">
                        <span className="text-[9px] font-bold text-slate-700 uppercase tracking-wider block">{t('chambers.totalAppts')}</span>
                        <div className="flex items-center gap-1.5 mt-1 text-blue-600">
                          <Users className="h-4 w-4" />
                          <span className="text-xl font-extrabold">{formatDigitsByLanguage(ch.totalAppointments, lang)}</span>
                        </div>
                      </div>
                    </div>
                </div>

                {/* Expanded Schedule Detail */}
                {isExpanded && (
                  <div className="border-t border-slate-200 px-5 pb-5 pt-4">
                      <h4 className="text-[10px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2 mb-3">
                        <Clock className="h-3.5 w-3.5 text-blue-600" />
                        {t('chambers.weeklySchedule')}
                      </h4>
                      
                      {ch.schedules && ch.schedules.length > 0 ? (
                        <div className="grid grid-cols-1 gap-2">
                          {ch.schedules.sort((a,b) => a.day - b.day).map((s, idx) => (
                            <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-xl border border-slate-200 bg-white shadow-sm">
                              <div className="flex items-center gap-3 mb-2 sm:mb-0">
                                <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-sm">
                                  {(() => {
                                    const days = t('chambers.daysFull') || ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
                                    return days[s.day]?.substring(0,1) || '';
                                  })()}
                                </span>
                                <div>
                                  <p className="text-sm font-bold text-slate-900">
                                    {(() => {
                                      const days = t('chambers.daysFull') || ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                                      return days[s.day] || '';
                                    })()}
                                  </p>
                                  <p className="text-xs text-blue-600 font-medium">{formatTime(s.startTime)} – {formatTime(s.endTime)}</p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-600 font-medium">{t('chambers.noSchedules')}</p>
                      )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
