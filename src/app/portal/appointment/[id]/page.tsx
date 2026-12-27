'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ChevronLeft,
  Loader2,
  AlertCircle,
  Activity,
  MapPin,
  Clock,
  Volume2,
  CheckCircle,
  Check,
  Sparkles,
  Users,
  AlertTriangle,
  X,
  CalendarX,
  CalendarClock,
  CreditCard,
} from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';

const translations = {
  en: {
    backBtn: 'Back to Portal',
    title: 'Appointment Ticket',
    subtitle: 'Track your live queue turn position in real-time.',
    doctor: 'Doctor',
    chamber: 'Chamber Location',
    slotTime: 'Scheduled Time',
    
    // Ticket card
    tokenLabel: 'PATIENT TOKEN',
    estimatedWait: 'Live Queue Status',
    nowServing: 'NOW CALLING',
    aheadLabel: 'Patients ahead of you',
    myToken: 'My Serial',
    statusLabel: 'Your Turn Status',
    
    // Status text & instructions
    waitingTitle: 'Please wait for your turn',
    waitingDesc: 'You can wait at home or inside the chamber. Keep checking this live page.',
    callingTitle: 'IT IS YOUR TURN NOW!',
    callingDesc: 'Please proceed directly to the consultation room immediately.',
    completedTitle: 'Consultation Done',
    completedDesc: 'Thank you for choosing Chamberly Doctor. Take care!',
    skippedTitle: 'Your turn was skipped',
    skippedDesc: 'It looks like you were not present when called. Please speak with the assistant to recall your token.',
    
    // Statuses
    waiting: 'Waiting',
    seeing_doctor: 'Calling Now',
    completed: 'Completed',
    skipped: 'Skipped',
    
    loadError: 'Failed to retrieve ticket details.',
    // Cancel/Reschedule
    cancelBtn: 'Cancel Appointment',
    rescheduleBtn: 'Reschedule',
    cancelConfirmTitle: 'Cancel this appointment?',
    cancelConfirmDesc: 'This action cannot be undone. Your slot will be freed.',
    cancelConfirm: 'Yes, Cancel Appointment',
    cancelling: 'Cancelling...',
    cancelledMsg: 'Appointment cancelled.',
    rescheduleTitle: 'Reschedule Appointment',
    rescheduleDesc: 'Choose a new date and time for your appointment.',
    newDateLabel: 'New Date',
    newTimeLabel: 'New Time',
    rescheduleConfirm: 'Confirm Reschedule',
    rescheduling: 'Rescheduling...',
    rescheduledMsg: 'Appointment rescheduled!',
    actionError: 'Failed. Please try again.',
    close: 'Close',
    billingTitle: 'Billing & Payment',
    payStatusPaid: 'Paid Online',
    payStatusPending: 'Unpaid',
    payOnlineBtn: 'Pay Online Now',
    totalFee: 'Total Consult Fee:',
    loadingTicket: 'Loading ticket details...',
    selectDateAndTime: 'Please select both date and time.',
    specialties: {
      Cardiology: 'Cardiology',
      Dermatology: 'Dermatology',
      Medicine: 'Medicine',
      Pediatrics: 'Pediatrics',
      'Gynecology & Obstetrics': 'Gynecology & Obstetrics',
      Orthopedics: 'Orthopedics',
      ENT: 'ENT',
      Psychiatry: 'Psychiatry',
      Neurology: 'Neurology',
      'General Surgery': 'General Surgery',
      'Dental/Dentistry': 'Dental/Dentistry',
      Ophthalmology: 'Ophthalmology',
    },
  },
  bn: {
    backBtn: 'পোর্টালে ফিরে যান',
    title: 'অ্যাপয়েন্টমেন্ট টিকিট',
    subtitle: 'রিয়েল-টাইমে আপনার সিরিয়াল ট্র্যাক করুন।',
    doctor: 'ডাক্তার',
    chamber: 'চেম্বারের ঠিকানা',
    slotTime: 'অ্যাপয়েন্টমেন্ট সময়',
    
    // Ticket card
    tokenLabel: 'পেশেন্ট টোকেন',
    estimatedWait: 'লাইভ সিরিয়াল স্ট্যাটাস',
    nowServing: 'এখন চলছে',
    aheadLabel: 'আপনার আগে আছেন',
    myToken: 'আমার সিরিয়াল',
    statusLabel: 'আপনার সিরিয়াল স্ট্যাটাস',
    
    // Status text & instructions
    waitingTitle: 'দয়া করে আপনার সিরিয়ালের জন্য অপেক্ষা করুন',
    waitingDesc: 'আপনি বাসা থেকে বা চেম্বারে অপেক্ষা করতে পারেন। এই পেজটিতে চোখ রাখুন।',
    callingTitle: 'এখনই আপনার সিরিয়াল!',
    callingDesc: 'অনুগ্রহ করে অবিলম্বে ডাক্তারের রুমে প্রবেশ করুন।',
    completedTitle: 'ভিজিট সম্পন্ন হয়েছে',
    completedDesc: 'চেম্বারলি ডক্টর ব্যবহারের জন্য ধন্যবাদ। ভালো থাকুন!',
    skippedTitle: 'আপনার সিরিয়াল পার হয়ে গেছে',
    skippedDesc: 'ডাকার সময় আপনাকে পাওয়া যায়নি। সিরিয়াল পুনরায় পেতে চেম্বার সহকারীর সাথে কথা বলুন।',
    
    // Statuses
    waiting: 'অপেক্ষমাণ',
    seeing_doctor: 'ডাকা হচ্ছে',
    completed: 'সম্পন্ন',
    skipped: 'বাদ দেওয়া',
    
    // Actions
    loadError: 'টিকিট ডিটেইলস লোড করতে ব্যর্থ হয়েছে।',
    cancelBtn: 'অ্যাপয়েন্টমেন্ট বাতিল করুন',
    rescheduleBtn: 'পুনরায় শিডিউল করুন',
    cancelConfirmTitle: 'এই অ্যাপয়েন্টমেন্ট বাতিল করবেন?',
    cancelConfirmDesc: 'এই কাজটি পূর্বাবস্থায় ফেরানো যাবে না। আপনার স্লট মুক্ত হবে।',
    cancelConfirm: 'হ্যাঁ, বাতিল করুন',
    cancelling: 'বাতিল হচ্ছে...',
    cancelledMsg: 'অ্যাপয়েন্টমেন্ট বাতিল হয়েছে।',
    rescheduleTitle: 'অ্যাপয়েন্টমেন্ট পুনরায় শিডিউল করুন',
    rescheduleDesc: 'আপনার অ্যাপয়েন্টমেন্টের জন্য নতুন তারিখ ও সময় বেছে নিন।',
    newDateLabel: 'নতুন তারিখ',
    newTimeLabel: 'নতুন সময়',
    rescheduleConfirm: 'পুনরায় শিডিউল নিশ্চিত করুন',
    rescheduling: 'শিডিউল হচ্ছে...',
    rescheduledMsg: 'অ্যাপয়েন্টমেন্ট পুনরায় শিডিউল হয়েছে!',
    actionError: 'ব্যর্থ হয়েছে। আবার চেষ্টা করুন।',
    close: 'বন্ধ করুন',
    billingTitle: 'বিলিং ও পেমেন্ট',
    payStatusPaid: 'পরিশোধিত (অনলাইন)',
    payStatusPending: 'বকেয়া (অপরিশোধিত)',
    payOnlineBtn: 'অনলাইনে পেমেন্ট করুন',
    totalFee: 'মোট ভিজিট ফি:',
    loadingTicket: 'টিকিট লোড হচ্ছে...',
    selectDateAndTime: 'অনুগ্রহ করে তারিখ ও সময় উভয়ই নির্বাচন করুন।',
    specialties: {
      Cardiology: 'হৃদরোগ বিশেষজ্ঞ',
      Dermatology: 'চর্মরোগ বিশেষজ্ঞ',
      Medicine: 'মেডিসিন',
      Pediatrics: 'শিশুরোগ বিশেষজ্ঞ',
      'Gynecology & Obstetrics': 'স্ত্রীরোগ ও প্রসূতিবিদ্যা',
      Orthopedics: 'অর্থোপেডিকস',
      ENT: 'নাক-কান-গলা বিশেষজ্ঞ',
      Psychiatry: 'মানসিক রোগ বিশেষজ্ঞ',
      Neurology: 'নিউরোলজি',
      'General Surgery': 'সাধারণ শল্যচিকিৎসা',
      'Dental/Dentistry': 'দন্ত চিকিৎসা',
      Ophthalmology: 'চক্ষুরোগ বিশেষজ্ঞ',
    },
  },
};

interface AppointmentDetail {
  id: string;
  doctorSlug: string;
  doctorNameEn: string | null;
  doctorNameBn: string | null;
  doctorSpecialty: string;
  chamberId: string;
  chamberNameEn: string | null;
  chamberNameBn: string | null;
  chamberAddressEn: string | null;
  chamberAddressBn: string | null;
  slotTime: string;
  status: string;
  token: {
    id: string;
    tokenNumber: number;
    status: string;
  } | null;
  billing: {
    total: number;
    paymentStatus: string;
  } | null;
  hasPrescription: boolean;
  prescriptionId: string | null;
}

interface LiveQueue {
  currentServing: number;
  patientsAhead: number;
  estimatedWaitMinutes: number;
  delayMinutes: number;
  isPaused: boolean;
}

export default function AppointmentTrackerPage() {
  const params = useParams();
  const { lang } = useLang();
  const t = translations[lang];

  const apptId = params.id as string;

  const [appointment, setAppointment] = useState<AppointmentDetail | null>(null);
  const [liveQueue, setLiveQueue] = useState<LiveQueue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pollingActive, setPollingActive] = useState(true);
  const [refreshRate, setRefreshRate] = useState(5);
  const [isConnected, setIsConnected] = useState(true);

  // Action state
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [newDate, setNewDate] = useState('');
  
  // Reschedule specific state
  const [doctorSchedules, setDoctorSchedules] = useState<any[]>([]);
  const [selectedSessionDate, setSelectedSessionDate] = useState<Date | null>(null);
  const [fetchingSchedules, setFetchingSchedules] = useState(false);

  const fetchTrackerDetails = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    try {
      const res = await fetch(`/api/portal/appointment/${apptId}`);
      if (!res.ok) throw new Error('Not found');
      const data = await res.json();
      setAppointment(data.appointment);
      setLiveQueue(data.liveQueue);
      if (data.queueRefreshRate) {
        setRefreshRate(data.queueRefreshRate);
      }
      
      // Stop polling if completed or cancelled
      if (data.appointment?.status === 'completed' || data.appointment?.status === 'cancelled') {
        setPollingActive(false);
      }
    } catch {
      setError(t.loadError);
    } finally {
      if (showLoader) setLoading(false);
    }
  }, [apptId, t.loadError]);

  useEffect(() => {
    fetchTrackerDetails(true);
  }, [fetchTrackerDetails]);

  useEffect(() => {
    if (showRescheduleModal && appointment) {
      setFetchingSchedules(true);
      fetch(`/api/portal/doctor/${appointment.doctorSlug}`)
        .then(res => res.json())
        .then(data => {
          const chamber = data.chambers?.find((c: any) => c.id === appointment.chamberId);
          if (chamber && chamber.schedules) {
            setDoctorSchedules(chamber.schedules);
          }
        })
        .catch(err => console.error(err))
        .finally(() => setFetchingSchedules(false));
    }
  }, [showRescheduleModal, appointment]);

  useEffect(() => {
    if (!pollingActive) return;
    
    let sse: EventSource | null = null;
    let reconnectTimer: NodeJS.Timeout;

    function connect() {
      // Connect to Patient SSE stream
      sse = new EventSource(`/api/portal/appointment/${apptId}/stream`);

      sse.onopen = () => {
        setIsConnected(true);
      };

      sse.onmessage = (event) => {
        try {
          setIsConnected(true);
          const data = JSON.parse(event.data);
          if (data.status === 'no_token') {
            // Token might have been deleted, stop polling
            setPollingActive(false);
            if (sse) sse.close();
            return;
          }

          setLiveQueue({
            currentServing: data.currentServing,
            patientsAhead: data.patientsAhead,
            estimatedWaitMinutes: data.estimatedWaitMinutes,
            delayMinutes: data.delayMinutes,
            isPaused: data.isPaused,
          });

          // Update token status and token number in the appointment state
          setAppointment((prev) => {
            if (!prev || !prev.token) return prev;
            if (prev.token.status !== data.status || prev.token.tokenNumber !== data.myToken) {
              // Stop polling if completed or skipped
              if (data.status === 'completed' || data.status === 'skipped') {
                setPollingActive(false);
                if (sse) sse.close();
              }
              return {
                ...prev,
                token: { 
                  ...prev.token, 
                  status: data.status,
                  tokenNumber: data.myToken ?? prev.token.tokenNumber
                },
              };
            }
            return prev;
          });

        } catch (e) {
          console.error('Patient SSE parsing error', e);
        }
      };

      sse.onerror = (err) => {
        console.error('Patient SSE Error', err);
        setIsConnected(false);
        if (sse) sse.close();
        // Auto-reconnect with 3s delay
        reconnectTimer = setTimeout(connect, 3000);
      };
    }
    
    connect();

    return () => {
      if (sse) sse.close();
      clearTimeout(reconnectTimer);
    };
  }, [pollingActive, apptId]);

  function formatDoctorName(slug: string): string {
    return slug
      .split('-')
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(' ');
  }

  function formatTime(isoString: string) {
    const d = new Date(isoString);
    const locale = lang === 'bn' ? 'bn-BD' : 'en-US';
    const datePart = d.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' });
    const timePart = d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: true });
    const formatted = lang === 'bn' ? `${datePart} - ${timePart}` : `${datePart} at ${timePart}`;
    return formatDigitsByLanguage(formatted, lang);
  }

  async function handleCancel() {
    setActionLoading(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/portal/appointments/${apptId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel' }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.details || d.error || t.actionError);
      }
      setShowCancelModal(false);
      setActionSuccess(t.cancelledMsg);
      setPollingActive(false);
      await fetchTrackerDetails(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.actionError);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReschedule() {
    if (!selectedSessionDate) {
      setActionError(lang === 'en' ? 'Please select an available session.' : 'দয়া করে একটি সেশন নির্বাচন করুন।');
      return;
    }
    setActionLoading(true);
    setActionError(null);
    try {
      // Just like booking, use midnight UTC for the session date
      const newSlotTime = selectedSessionDate.toISOString();
      const res = await fetch(`/api/portal/appointments/${apptId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reschedule', newSlotTime }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.details || d.error || t.actionError);
      }
      setShowRescheduleModal(false);
      setActionSuccess(t.rescheduledMsg);
      await fetchTrackerDetails(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.actionError);
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-3">
        <Loader2 className="h-8 w-8 text-blue-500 animate-spin" />
        <span className="text-xs text-slate-700 font-semibold">{t.loadingTicket}</span>
      </div>
    );
  }

  if (error || !appointment) {
    return (
      <div className="p-5 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-4 max-w-md mx-auto mt-10">
        <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
        <p className="text-sm font-semibold text-red-400">{error || t.loadError}</p>
        <Link href="/portal" className="inline-flex items-center space-x-1.5 text-xs text-blue-500 font-bold hover:underline">
          <ChevronLeft className="h-4 w-4" />
          <span>{t.backBtn}</span>
        </Link>
      </div>
    );
  }

  const token = appointment.token;
  const tokenStatus = token?.status || 'waiting';
  // 'scheduled' is the correct DB status for an active appointment
  const canAct = appointment.status === 'scheduled' && tokenStatus !== 'in_chamber' && tokenStatus !== 'completed' && tokenStatus !== 'skipped';

  let activeStep = 0; // Booked
  if (tokenStatus === 'waiting') activeStep = 1;
  else if (tokenStatus === 'in_chamber') activeStep = 2;  // was 'seeing_doctor' — wrong enum
  else if (tokenStatus === 'completed') activeStep = 3;

  return (
    <div className="space-y-6">
      {/* Success Toast */}
      {actionSuccess && (
        <div className="fixed top-4 right-4 z-[100] flex items-center gap-2 bg-emerald-900/90 border border-emerald-700 text-emerald-200 text-xs font-semibold px-4 py-3 rounded-xl shadow-xl">
          <CheckCircle className="h-4 w-4 text-emerald-400" />
          {actionSuccess}
          <button onClick={() => setActionSuccess(null)}><X className="h-3.5 w-3.5 ml-2" /></button>
        </div>
      )}

      {/* Cancel Confirm Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white border border-red-800/50 rounded-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <CalendarX className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">{t.cancelConfirmTitle}</h3>
                <p className="text-xs text-slate-700 mt-1">{t.cancelConfirmDesc}</p>
              </div>
            </div>
            {actionError && <p className="text-xs text-red-400 bg-red-950/40 border border-red-800/50 rounded-xl p-3">{actionError}</p>}
            <div className="flex flex-col gap-3">
              <button onClick={handleCancel} disabled={actionLoading}
                className="w-full flex items-center justify-center gap-2 py-3 bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-colors">
                {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarX className="h-4 w-4" />}
                {actionLoading ? t.cancelling : t.cancelConfirm}
              </button>
              <button onClick={() => { setShowCancelModal(false); setActionError(null); }} disabled={actionLoading}
                className="w-full py-3 text-xs font-bold text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors disabled:opacity-50">
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {showRescheduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white border border-blue-800/50 rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <CalendarClock className="h-5 w-5 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">{t.rescheduleTitle}</h3>
                  <p className="text-xs text-slate-700 mt-1">{t.rescheduleDesc}</p>
                </div>
              </div>
              <button onClick={() => { setShowRescheduleModal(false); setActionError(null); }}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-700 hover:text-slate-900">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{t.newDateLabel}</label>
                <input type="date" value={newDate} onChange={(e) => {
                    setNewDate(e.target.value);
                    setSelectedSessionDate(null);
                  }}
                  min={new Date().toISOString().split('T')[0]}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-500" />
              </div>
              
              {/* Render Available Sessions for the selected Date */}
              {newDate && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">
                    {lang === 'en' ? 'Available Sessions' : 'এভেইলেবল সেশন'}
                  </label>
                  {fetchingSchedules ? (
                    <div className="flex items-center justify-center p-4">
                      <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
                    </div>
                  ) : (() => {
                    const d = new Date(newDate);
                    const dayOfWeek = d.getDay();
                    const todaySchedules = doctorSchedules.filter(s => s.day === dayOfWeek);
                    
                    if (todaySchedules.length === 0) {
                      return <p className="text-xs text-red-500 font-medium bg-red-50 p-3 rounded-xl border border-red-100">{lang === 'en' ? 'No sessions available on this day.' : 'এই দিনে কোনো সেশন নেই।'}</p>;
                    }

                    return todaySchedules.map((s, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSelectedSessionDate(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())))}
                        className={`w-full py-4 px-4 rounded-xl border text-center transition-all ${
                          selectedSessionDate ? "bg-emerald-50 border-emerald-500 text-emerald-700 shadow-sm shadow-emerald-500/10" : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-blue-300"
                        }`}
                      >
                         <div className="flex flex-col items-center gap-1.5">
                            <span className={`text-[11px] font-extrabold uppercase tracking-widest ${selectedSessionDate ? 'text-emerald-600' : 'text-slate-500'}`}>
                              {lang === 'en' ? 'Chamber Session' : 'চেম্বার সেশন'}
                            </span>
                            <div className="flex items-center gap-2">
                              <Clock className={`h-4 w-4 ${selectedSessionDate ? 'text-emerald-500' : 'text-blue-500'}`} />
                              <span className="text-sm font-black">
                                {s.startTime} - {s.endTime}
                              </span>
                            </div>
                         </div>
                      </button>
                    ));
                  })()}
                </div>
              )}
            </div>
            {actionError && <p className="text-xs text-red-400 bg-red-950/40 border border-red-800/50 rounded-xl p-3">{actionError}</p>}
            <button onClick={handleReschedule} disabled={actionLoading}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-colors">
              {actionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CalendarClock className="h-3.5 w-3.5" />}
              {actionLoading ? t.rescheduling : t.rescheduleConfirm}
            </button>
          </div>
        </div>
      )}

      {/* Back link */}
      <Link href="/portal" className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 transition-colors">
        <ChevronLeft className="h-4 w-4" />
        <span>{t.backBtn}</span>
      </Link>

      {/* Tracker Title */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Activity className="h-5 w-5 text-blue-500 animate-pulse" />
            {t.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-1">{t.subtitle}</p>
        </div>
        {!isConnected && pollingActive && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 border border-red-200 text-red-600 text-[10px] font-bold rounded-full animate-pulse shadow-sm">
            <div className="h-2 w-2 rounded-full bg-red-500 animate-ping absolute" />
            <div className="h-2 w-2 rounded-full bg-red-600 relative" />
            {lang === 'en' ? 'Reconnecting...' : 'রিকানেক্টিং...'}
          </div>
        )}
      </div>

      {/* ── Giant Ticket Card ── */}
      {token && (
        <div className="relative overflow-hidden rounded-3xl border border-blue-500/20 bg-gradient-to-br from-slate-950 to-slate-900/60 p-6 sm:p-8 shadow-2xl flex flex-col items-center text-center">
          <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-blue-500/5 blur-[50px] pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-32 h-32 rounded-full bg-indigo-500/5 blur-[50px] pointer-events-none" />
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-8 rounded-r-full bg-[#020617] border-y border-r border-slate-200" />
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-4 h-8 rounded-l-full bg-[#020617] border-y border-l border-slate-200" />
          <span className="text-[10px] font-bold text-slate-600 uppercase tracking-[0.2em] mb-1">{t.tokenLabel}</span>
          <div className="text-5xl sm:text-6xl font-black text-slate-900 leading-none mb-4">#{formatDigitsByLanguage(token.tokenNumber, lang)}</div>
          
          {/* Visual queue progress stepper */}
          <div className="w-full max-w-xs sm:max-w-sm mx-auto my-6 px-1">
            <div className="relative flex items-center justify-between">
              {/* Connecting line */}
              <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[3px] bg-slate-100 pointer-events-none rounded-full">
                <div 
                  className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-500 transition-all duration-500 rounded-full" 
                  style={{ width: `${(activeStep / 3) * 100}%` }}
                />
              </div>

              {/* Steps circles */}
              {[
                { labelEn: 'Booked', labelBn: 'নিশ্চিত বুকিং' },
                { labelEn: 'Waiting', labelBn: 'অপেক্ষমাণ' },
                { labelEn: 'Calling', labelBn: 'ডাকা হচ্ছে' },
                { labelEn: 'Completed', labelBn: 'সম্পন্ন' }
              ].map((step, idx) => {
                const isPassed = idx < activeStep;
                const isCurrent = idx === activeStep;

                let circleBg = 'bg-white border-slate-200 text-slate-600';
                if (isCurrent) {
                  circleBg = 'bg-blue-600 border-blue-400 text-white ring-4 ring-blue-500/20 shadow-[0_0_15px_rgba(37,99,235,0.5)]';
                  if (idx === 2) {
                    circleBg = 'bg-emerald-600 border-emerald-400 text-white ring-4 ring-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.5)]';
                  }
                } else if (isPassed) {
                  circleBg = 'bg-white border-indigo-500 text-indigo-400';
                }

                return (
                  <div key={idx} className="relative z-10 flex flex-col items-center">
                    <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold transition-all duration-300 ${circleBg}`}>
                      {isPassed ? (
                        <Check className="h-4 w-4" />
                      ) : isCurrent && idx === 2 ? (
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                        </span>
                      ) : (
                        formatDigitsByLanguage(idx + 1, lang)
                      )}
                    </div>
                    <span className={`text-[9px] sm:text-[10px] font-bold mt-2.5 whitespace-nowrap ${isCurrent ? 'text-slate-900 font-extrabold scale-105' : 'text-slate-600'} transition-all`}>
                      {lang === 'en' ? step.labelEn : step.labelBn}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="w-full h-px border-t border-dashed border-slate-200 my-4" />

          {tokenStatus === 'seeing_doctor' && (
            <div className="space-y-4 py-2">
              <div className="inline-flex items-center space-x-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full animate-bounce">
                <Volume2 className="h-4 w-4" />
                <span>{t.callingTitle}</span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">{t.callingTitle}</h2>
              <p className="text-xs sm:text-sm text-emerald-400/90 font-semibold max-w-xs">{t.callingDesc}</p>
            </div>
          )}
          {tokenStatus === 'completed' && (
            <div className="space-y-3 py-2">
              <CheckCircle className="h-10 w-10 text-emerald-500 mx-auto" />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">{t.completedTitle}</h2>
              <p className="text-xs text-slate-700 font-medium max-w-xs">{t.completedDesc}</p>
            </div>
          )}
          {tokenStatus === 'skipped' && (
            <div className="space-y-3 py-2">
              <AlertTriangle className="h-10 w-10 text-amber-500 mx-auto animate-pulse" />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">{t.skippedTitle}</h2>
              <p className="text-xs text-slate-700 font-medium max-w-xs">{t.skippedDesc}</p>
            </div>
          )}
          {tokenStatus === 'waiting' && liveQueue && (
            <div className="w-full space-y-5 py-2">
              <div className="inline-flex items-center space-x-1.5 bg-blue-500/10 border border-blue-500/30 text-blue-400 text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full">
                <Sparkles className="h-3 w-3" />
                <span>{t.waitingTitle}</span>
              </div>
              <div className="grid grid-cols-2 gap-4 w-full max-w-sm mx-auto">
                <div className="bg-slate-50 border border-slate-200 p-3 rounded-2xl">
                  <span className="text-[9px] font-bold text-slate-600 block mb-1 uppercase tracking-wider">{t.nowServing}</span>
                  <span className="text-lg font-extrabold text-slate-900">{liveQueue.currentServing > 0 ? `#${formatDigitsByLanguage(liveQueue.currentServing, lang)}` : '—'}</span>
                </div>
                <div className="bg-slate-50 border border-slate-200 p-3 rounded-2xl">
                  <span className="text-[9px] font-bold text-slate-600 block mb-1 uppercase tracking-wider">{t.myToken}</span>
                  <span className="text-lg font-extrabold text-blue-400 flex items-center justify-center gap-1">
                    <Users className="h-4 w-4 text-blue-500 shrink-0" />
                    <span>#{formatDigitsByLanguage(token.tokenNumber, lang)}</span>
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-700 font-medium leading-relaxed max-w-xs mx-auto">{t.waitingDesc}</p>
            </div>
          )}
        </div>
      )}

      {/* ── Cancel / Reschedule Actions ── */}
      {canAct && (
        <div className="flex gap-3">
          <button
            onClick={() => { setShowRescheduleModal(true); setActionError(null); }}
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-white hover:bg-slate-100 border border-slate-200 text-[#1E293B] text-xs font-bold rounded-xl transition-colors"
          >
            <CalendarClock className="h-3.5 w-3.5 text-blue-400" />
            {t.rescheduleBtn}
          </button>
          <button
            onClick={() => { setShowCancelModal(true); setActionError(null); }}
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-red-950/40 hover:bg-red-900/50 border border-red-800/50 text-red-400 text-xs font-bold rounded-xl transition-colors"
          >
            <CalendarX className="h-3.5 w-3.5" />
            {t.cancelBtn}
          </button>
        </div>
      )}

      {/* ── Booking Details Card ── */}
      <div className="glass-card rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1">
            <span className="text-slate-600 font-bold uppercase tracking-wider text-[9px]">{t.doctor}</span>
            <p className="font-extrabold text-slate-900 text-sm">
              {lang === 'en'
                ? (appointment.doctorNameEn || formatDoctorName(appointment.doctorSlug))
                : (appointment.doctorNameBn || appointment.doctorNameEn || formatDoctorName(appointment.doctorSlug))}
            </p>
            <p className="text-blue-400 font-semibold">
              {t.specialties[appointment.doctorSpecialty as keyof typeof t.specialties] || appointment.doctorSpecialty}
            </p>
          </div>
          <div className="space-y-1">
            <span className="text-slate-600 font-bold uppercase tracking-wider text-[9px]">{t.slotTime}</span>
            <p className="font-bold text-[#1E293B] flex items-center gap-1">
              <Clock className="h-4 w-4 text-slate-600 shrink-0" />
              <span>{formatTime(appointment.slotTime)}</span>
            </p>
          </div>
          <div className="space-y-1 sm:col-span-2 pt-2 border-t border-slate-200">
            <span className="text-slate-600 font-bold uppercase tracking-wider text-[9px]">{t.chamber}</span>
            <p className="font-bold text-slate-900 flex items-center gap-1">
              <MapPin className="h-4 w-4 text-slate-600 shrink-0" />
              <span>{lang === 'en' ? appointment.chamberNameEn : appointment.chamberNameBn}</span>
            </p>
            <p className="text-slate-700 pl-5 leading-normal">
              {lang === 'en' ? appointment.chamberAddressEn : appointment.chamberAddressBn}
            </p>
          </div>
        </div>
      </div>

      {/* ── Prescription Card ── */}
      {appointment.hasPrescription && appointment.prescriptionId && (
        <div className="glass-card rounded-2xl border border-emerald-500/30 p-5 space-y-4 bg-emerald-950/10">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-emerald-500/10 rounded-xl flex items-center justify-center border border-emerald-500/20">
              <Sparkles className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Prescription Available</h3>
              <p className="text-xs text-slate-700">Your doctor has finalized your prescription.</p>
            </div>
          </div>
          <Link href={`/portal/prescription/${appointment.prescriptionId}`} className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-colors shadow-lg shadow-emerald-600/20">
            View & Download Prescription
          </Link>
        </div>
      )}

      {/* ── Billing Card ── */}
      {appointment.billing && (
        <div className="glass-card rounded-2xl border border-slate-200 p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-blue-400" />
              {t.billingTitle}
            </h3>
            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
              appointment.billing.paymentStatus === 'paid'
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                : 'bg-amber-500/15 text-amber-400 border-amber-500/25'
            }`}>
              {appointment.billing.paymentStatus === 'paid' ? t.payStatusPaid : t.payStatusPending}
            </span>
          </div>
          
          <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200">
            <span className="text-slate-700">{t.totalFee}</span>
            <span className="font-extrabold text-slate-900 text-sm">৳{formatDigitsByLanguage(appointment.billing.total, lang)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
