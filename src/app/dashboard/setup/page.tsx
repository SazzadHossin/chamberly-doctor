'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Activity,
  User,
  Building2,
  Calendar,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  ShieldAlert,
  Globe,
  Loader2,
} from 'lucide-react';
import { formatDigitsByLanguage } from '@/lib/name-helper';
import { useTranslation } from '@/context/LanguageContext';


interface DaySchedule {
  checked: boolean;
  day: number;
  startTime: string;
  endTime: string;
  consultationDuration: number;
  bufferTime: number;
}

const DAYS_KEY = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

export default function SetupPage() {
  const router = useRouter();
  const { t, lang, setLang } = useTranslation();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // States
  const [experience, setExperience] = useState<string>('');
  const [education, setEducation] = useState<string>('');
  const [about, setAbout] = useState<string>('');

  const [chamberName, setChamberName] = useState<string>('');
  const [chamberAddress, setChamberAddress] = useState<string>('');

  const [firstVisitFee, setFirstVisitFee] = useState<string>('500');
  const [followUpFee, setFollowUpFee] = useState<string>('300');

  // Documents Upload States
  const [bmdcCertificateUrl, setBmdcCertificateUrl] = useState<string>('');
  const [nidScanUrl, setNidScanUrl] = useState<string>('');
  const [uploadingBmdc, setUploadingBmdc] = useState(false);
  const [uploadingNid, setUploadingNid] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const handleFileUpload = async (file: File, type: 'bmdc' | 'nid') => {
    if (type === 'bmdc') setUploadingBmdc(true);
    else setUploadingNid(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('setup.uploadError'));

      if (type === 'bmdc') setBmdcCertificateUrl(data.fileUrl);
      else setNidScanUrl(data.fileUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('setup.uploadError'));
    } finally {
      if (type === 'bmdc') setUploadingBmdc(false);
      else setUploadingNid(false);
    }
  };

  const [schedules, setSchedules] = useState<DaySchedule[]>(
    Array.from({ length: 7 }, (_, i) => ({
      checked: false,
      day: i,
      startTime: '17:00',
      endTime: '21:00',
      consultationDuration: 15,
      bufferTime: 5,
    }))
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    import('@/lib/auth-client').then(({ fetchAuthPayload }) => {
      fetchAuthPayload().then((user) => {
        if (!user || user.role !== 'doctor') {
          router.replace('/dashboard');
        }
      });
    });
  }, [router]);

  useEffect(() => {
    const saved = localStorage.getItem('lang') as 'en' | 'bn' | null;
    if (saved) setLang(saved);
  }, [setLang]);

  const toggleLang = () => setLang(lang === 'en' ? 'bn' : 'en');

  const handleDayCheck = (index: number) => {
    setSchedules((prev) =>
      prev.map((s, i) => (i === index ? { ...s, checked: !s.checked } : s))
    );
  };

  const handleScheduleChange = (index: number, key: keyof DaySchedule, value: any) => {
    setSchedules((prev) =>
      prev.map((s, i) => (i === index ? { ...s, [key]: value } : s))
    );
  };

  // Validators for each step
  const validateStep1 = () => {
    if (!experience || isNaN(Number(experience)) || Number(experience) < 0) {
      setError(t('setup.expError'));
      return false;
    }
    if (!education.trim() || education.length < 2) {
      setError(t('setup.eduError'));
      return false;
    }
    if (!bmdcCertificateUrl || !nidScanUrl) {
      setError(t('setup.fileRequiredError'));
      return false;
    }
    setError(null);
    return true;
  };

  const validateStep2 = () => {
    if (!chamberName.trim() || chamberName.length < 2) {
      setError(t('setup.chamberNameError'));
      return false;
    }
    if (!chamberAddress.trim() || chamberAddress.length < 5) {
      setError(t('setup.chamberAddressError'));
      return false;
    }
    setError(null);
    return true;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) setStep(2);
    else if (step === 2 && validateStep2()) setStep(3);
  };

  const handleBack = () => {
    setError(null);
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const activeSchedules = schedules.filter((s) => s.checked);
    if (activeSchedules.length === 0) {
      setError(t('setup.scheduleError'));
      return;
    }

    // Verify time validation
    for (const sch of activeSchedules) {
      const [startH, startM] = sch.startTime.split(':').map(Number);
      const [endH, endM] = sch.endTime.split(':').map(Number);
      if (startH * 60 + startM >= endH * 60 + endM) {
        setError(t('setup.timeError'));
        return;
      }
    }

    if (!termsAccepted) {
      setError(
        lang === 'en'
          ? 'You must accept the Terms & Conditions and Privacy Policy.'
          : 'আপনাকে অবশ্যই শর্তাবলী এবং গোপনীয়তা নীতি মেনে নিতে হবে।'
      );
      return;
    }

    setLoading(true);

    const payload = {
      experience: Number(experience),
      education,
      about,
      chamberName,
      chamberAddress,
      firstVisitFee: Number(formatDigitsByLanguage(firstVisitFee, 'en')),
      followUpFee: Number(formatDigitsByLanguage(followUpFee, 'en')),
      schedules: activeSchedules.map((s) => ({
        day: s.day,
        startTime: s.startTime,
        endTime: s.endTime,
        consultationDuration: Number(s.consultationDuration),
        bufferTime: Number(s.bufferTime),
      })),
      bmdcCertificateUrl,
      nidScanUrl,
    };

    try {
      const res = await fetch('/api/dashboard/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('setup.submitError'));

      setSuccessMsg(t('setup.successMsg'));
      setTimeout(() => {
        router.push('/dashboard');
        router.refresh();
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('setup.submitError'));
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020617] flex flex-col justify-center py-10 px-4 relative overflow-hidden bg-grid-pattern">
      {/* Ambient background glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[60vw] h-[60vw] rounded-full bg-blue-500/10 blur-[130px] pointer-events-none z-0" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-indigo-500/10 blur-[130px] pointer-events-none z-0" />

      {/* Language selector */}
      <div className="absolute top-4 right-4 z-50">
        <button
          onClick={toggleLang}
          className="flex items-center space-x-1 text-xs font-semibold bg-white/80 hover:bg-slate-100 text-slate-700 hover:text-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-200 transition-colors"
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
        </button>
      </div>

      <div className="w-full max-w-xl mx-auto relative z-10">
        <div className="text-center mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {t('setup.title')}
          </h1>
          <p className="text-sm text-slate-700 mt-2 max-w-sm mx-auto">
            {t('setup.subtitle')}
          </p>
        </div>

        {/* Progress steps */}
        <div className="grid grid-cols-3 gap-2 text-center text-[10px] sm:text-xs text-slate-700 font-semibold mb-6">
          <div
            className={`pb-2 border-b-2 transition-all ${
              step >= 1 ? 'border-blue-500 text-blue-400' : 'border-slate-200'
            }`}
          >
            {t('setup.stepProfile')}
          </div>
          <div
            className={`pb-2 border-b-2 transition-all ${
              step >= 2 ? 'border-blue-500 text-blue-400' : 'border-slate-200'
            }`}
          >
            {t('setup.stepChamber')}
          </div>
          <div
            className={`pb-2 border-b-2 transition-all ${
              step >= 3 ? 'border-blue-500 text-blue-400' : 'border-slate-200'
            }`}
          >
            {t('setup.stepSchedule')}
          </div>
        </div>

        {/* Card Form */}
        <div className="bg-white/60 backdrop-blur-xl rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-2xl">
          {error && (
            <div className="mb-5 p-3.5 bg-red-950/40 border border-red-800/60 rounded-xl text-xs sm:text-sm text-red-400 flex items-start space-x-2">
              <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-5 p-3.5 bg-emerald-950/40 border border-emerald-800/60 rounded-xl text-xs sm:text-sm text-emerald-400 flex items-start space-x-2">
              <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* ── Step 1: Profile Details ── */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    <User className="h-3 w-3 inline mr-1 text-blue-400" />
                    {t('setup.experienceLabel')} *
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    placeholder={t('setup.experiencePlaceholder')}
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50/80 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t('setup.educationLabel')} *
                  </label>
                  <input
                    type="text"
                    value={education}
                    onChange={(e) => setEducation(e.target.value)}
                    placeholder={t('setup.educationPlaceholder')}
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50/80 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t('setup.aboutLabel')}
                  </label>
                  <textarea
                    value={about}
                    onChange={(e) => setAbout(e.target.value)}
                    placeholder={t('setup.aboutPlaceholder')}
                    rows={4}
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50/80 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t('setup.bmdcUploadLabel')} *
                    </label>
                    <div className="relative border border-dashed border-slate-200 hover:border-blue-500 rounded-xl p-3 bg-slate-50 hover:bg-white/60 transition-colors flex flex-col items-center justify-center text-center h-20 overflow-hidden">
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(file, 'bmdc');
                        }}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        disabled={uploadingBmdc}
                      />
                      {uploadingBmdc ? (
                        <div className="flex items-center gap-1 text-xs text-blue-400 font-medium py-1">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>{t('setup.uploading')}</span>
                        </div>
                      ) : bmdcCertificateUrl ? (
                        <div className="text-center py-1">
                          <span className="text-[10px] text-emerald-400 font-semibold block">
                            ✓ {t('setup.uploadSuccess')}
                          </span>
                          <span
                            className="text-[8px] text-slate-600 truncate block max-w-[150px] mt-0.5"
                            title={bmdcCertificateUrl}
                          >
                            {bmdcCertificateUrl.split('/').pop()}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-600 font-medium py-1">
                          Upload PDF / Image
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t('setup.nidUploadLabel')} *
                    </label>
                    <div className="relative border border-dashed border-slate-200 hover:border-blue-500 rounded-xl p-3 bg-slate-50 hover:bg-white/60 transition-colors flex flex-col items-center justify-center text-center h-20 overflow-hidden">
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(file, 'nid');
                        }}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        disabled={uploadingNid}
                      />
                      {uploadingNid ? (
                        <div className="flex items-center gap-1 text-xs text-blue-400 font-medium py-1">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>{t('setup.uploading')}</span>
                        </div>
                      ) : nidScanUrl ? (
                        <div className="text-center py-1">
                          <span className="text-[10px] text-emerald-400 font-semibold block">
                            ✓ {t('setup.uploadSuccess')}
                          </span>
                          <span
                            className="text-[8px] text-slate-600 truncate block max-w-[150px] mt-0.5"
                            title={nidScanUrl}
                          >
                            {nidScanUrl.split('/').pop()}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-600 font-medium py-1">
                          Upload PDF / Image
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleNext}
                    className="w-full flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3.5 rounded-xl transition-all shadow-lg shadow-blue-500/20 text-sm"
                  >
                    <span>{t('setup.nextBtn')}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* ── Step 2: Chamber Details ── */}
            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    <Building2 className="h-3 w-3 inline mr-1 text-blue-400" />
                    {t('setup.chamberNameLabel')} *
                  </label>
                  <input
                    type="text"
                    value={chamberName}
                    onChange={(e) => setChamberName(e.target.value)}
                    placeholder={t('setup.chamberNamePlaceholder')}
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50/80 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t('setup.chamberAddressLabel')} *
                  </label>
                  <input
                    type="text"
                    value={chamberAddress}
                    onChange={(e) => setChamberAddress(e.target.value)}
                    placeholder={t('setup.chamberAddressPlaceholder')}
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50/80 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                </div>

                <div className="flex space-x-3 pt-2">
                  <button
                    type="button"
                    onClick={handleBack}
                    className="flex-1 flex items-center justify-center space-x-1 bg-slate-850 hover:bg-slate-100 text-slate-700 font-semibold py-3 rounded-xl transition-all text-sm border border-slate-200"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>{t('setup.backBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="flex-1 flex items-center justify-center space-x-1 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3 rounded-xl transition-all text-sm shadow-lg shadow-blue-500/20"
                  >
                    <span>{t('setup.nextBtn')}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* ── Step 3: Schedules & Fees ── */}
            {step === 3 && (
              <div className="space-y-5">
                {/* Fees */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      <span className="font-bold text-blue-400 mr-1 select-none">৳</span>
                      {t('setup.firstVisitLabel')} *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatDigitsByLanguage(firstVisitFee, lang)}
                      onChange={(e) => {
                        const cleanVal = e.target.value.replace(/[^0-9০-৯]/g, '');
                        setFirstVisitFee(formatDigitsByLanguage(cleanVal, 'en'));
                      }}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50/80 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      <span className="font-bold text-blue-400 mr-1 select-none">৳</span>
                      {t('setup.followUpLabel')} *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatDigitsByLanguage(followUpFee, lang)}
                      onChange={(e) => {
                        const cleanVal = e.target.value.replace(/[^0-9০-৯]/g, '');
                        setFollowUpFee(formatDigitsByLanguage(cleanVal, 'en'));
                      }}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50/80 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                  </div>
                </div>

                {/* Schedules */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-3">
                    <Calendar className="h-3.5 w-3.5 inline mr-1 text-blue-400" />
                    {t('setup.schedulesLabel')} *
                  </label>

                  <div className="space-y-3.5 max-h-[300px] overflow-y-auto pr-1">
                    {schedules.map((sch, idx) => (
                      <div
                        key={sch.day}
                        className={`p-3 rounded-xl border transition-all ${
                          sch.checked
                            ? 'bg-slate-50/80 border-blue-500/40'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        {/* Day checkbox */}
                        <div className="flex items-center justify-between">
                          <label className="flex items-center space-x-2 text-xs font-bold text-slate-900 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={sch.checked}
                              onChange={() => handleDayCheck(idx)}
                              className="rounded border-slate-200 text-blue-600 focus:ring-blue-500 focus:ring-offset-slate-950 w-4 h-4"
                            />
                            <span>{t('setup.' + DAYS_KEY[sch.day])}</span>
                          </label>
                        </div>

                        {/* Hours Inputs */}
                        {sch.checked && (
                          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5 border-t border-slate-200">
                            {/* Start Time */}
                            <div>
                              <span className="block text-[10px] font-semibold text-slate-700 mb-0.5">
                                {t('setup.startTimeLabel')}
                              </span>
                              <input
                                type="time"
                                value={sch.startTime}
                                onChange={(e) =>
                                  handleScheduleChange(idx, 'startTime', e.target.value)
                                }
                                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-900 text-xs focus:outline-none"
                              />
                            </div>

                            {/* End Time */}
                            <div>
                              <span className="block text-[10px] font-semibold text-slate-700 mb-0.5">
                                {t('setup.endTimeLabel')}
                              </span>
                              <input
                                type="time"
                                value={sch.endTime}
                                onChange={(e) =>
                                  handleScheduleChange(idx, 'endTime', e.target.value)
                                }
                                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-900 text-xs focus:outline-none"
                              />
                            </div>

                            {/* Duration */}
                            <div>
                              <span className="block text-[10px] font-semibold text-slate-700 mb-0.5">
                                {t('setup.durationLabel')}
                              </span>
                              <input
                                type="number"
                                min="1"
                                value={sch.consultationDuration}
                                onChange={(e) =>
                                  handleScheduleChange(
                                    idx,
                                    'consultationDuration',
                                    Number(e.target.value)
                                  )
                                }
                                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-900 text-xs focus:outline-none"
                              />
                            </div>

                            {/* Buffer */}
                            <div>
                              <span className="block text-[10px] font-semibold text-slate-700 mb-0.5">
                                {t('setup.bufferLabel')}
                              </span>
                              <input
                                type="number"
                                min="0"
                                value={sch.bufferTime}
                                onChange={(e) =>
                                  handleScheduleChange(
                                    idx,
                                    'bufferTime',
                                    Number(e.target.value)
                                  )
                                }
                                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-900 text-xs focus:outline-none"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Terms and Conditions Checkbox */}
                <div className="flex items-start space-x-2 py-2 border-t border-slate-200">
                  <input
                    id="setup-terms"
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-slate-200 bg-white text-blue-600 focus:ring-blue-500/50"
                  />
                  <label htmlFor="setup-terms" className="text-xs text-slate-700 font-medium">
                    {lang === 'en' ? (
                      <span>
                        I agree to the{' '}
                        <Link href="/terms" target="_blank" className="text-blue-500 hover:underline">
                          Terms & Conditions
                        </Link>{' '}
                        and{' '}
                        <Link href="/privacy" target="_blank" className="text-blue-500 hover:underline">
                          Privacy Policy
                        </Link>
                      </span>
                    ) : (
                      <span>
                        আমি সাইটের{' '}
                        <Link href="/terms" target="_blank" className="text-blue-500 hover:underline">
                          শর্তাবলী
                        </Link>{' '}
                        এবং{' '}
                        <Link href="/privacy" target="_blank" className="text-blue-500 hover:underline">
                          গোপনীয়তা নীতি
                        </Link>{' '}
                        মেনে নিচ্ছি
                      </span>
                    )}
                  </label>
                </div>

                <div className="flex space-x-3 pt-2">
                  <button
                    type="button"
                    onClick={handleBack}
                    disabled={loading}
                    className="flex-1 flex items-center justify-center space-x-1 bg-slate-850 hover:bg-slate-100 text-slate-700 font-semibold py-3.5 rounded-xl transition-all text-sm border border-slate-200 disabled:opacity-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>{t('setup.backBtn')}</span>
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3.5 rounded-xl transition-all text-sm shadow-lg shadow-blue-500/20 disabled:opacity-50"
                  >
                    {loading ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 className="h-4.5 w-4.5" />
                        <span>{t('setup.submitBtn')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
