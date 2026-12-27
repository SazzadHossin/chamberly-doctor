'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Activity,
  User,
  Mail,
  Lock,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { useLang } from '@/context/LanguageContext';

const translations = {
  en: {
    title: 'Reset Password',
    subtitle: 'Enter your email or phone number to reset your password.',
    identityLabel: 'Email or Mobile Number',
    identityPlaceholder: 'e.g. 01700000000 or doctor@example.com',
    sendReset: 'Send Verification Code',
    backToLogin: 'Back to Login',
    successSend: 'Verification instructions sent successfully.',
    successReset: 'Password reset successful! Redirecting to login...',
    resetFail: 'Reset request failed. Please check your credentials and try again.',
    newPasswordLabel: 'New Password',
    confirmPasswordLabel: 'Confirm New Password',
    otpLabel: 'Verification OTP (6 Digits)',
    submitReset: 'Update Password',
    passwordMismatch: 'Passwords do not match.',
    methodSmsInfo: 'We have sent a 6-digit OTP code to your registered mobile number.',
    methodEmailInfo: 'We have sent password reset instructions to your email address.',
  },
  bn: {
    title: 'পাসওয়ার্ড রিসেট করুন',
    subtitle: 'আপনার পাসওয়ার্ড রিসেট করতে ইমেল বা মোবাইল নম্বর দিন।',
    identityLabel: 'ইমেল বা মোবাইল নম্বর',
    identityPlaceholder: 'যেমন: 01700000000 বা doctor@example.com',
    sendReset: 'ভেরিফিকেশন কোড পাঠান',
    backToLogin: 'লগইন পেজে ফিরুন',
    successSend: 'ভেরিফিকেশন নির্দেশাবলী সফলভাবে পাঠানো হয়েছে।',
    successReset: 'পাসওয়ার্ড সফলভাবে রিসেট হয়েছে! লগইন পেজে নিয়ে যাওয়া হচ্ছে...',
    resetFail: 'রিসেট অনুরোধ ব্যর্থ হয়েছে। আবার চেষ্টা করুন।',
    newPasswordLabel: 'নতুন পাসওয়ার্ড',
    confirmPasswordLabel: 'নতুন পাসওয়ার্ড নিশ্চিত করুন',
    otpLabel: 'ভেরিফিকেশন OTP (৬ ডিজিট)',
    submitReset: 'পাসওয়ার্ড আপডেট করুন',
    passwordMismatch: 'পাসওয়ার্ড দুটি মেলেনি।',
    methodSmsInfo: 'আমরা আপনার নিবন্ধিত মোবাইল নম্বরে একটি ৬ ডিজিটের OTP কোড পাঠিয়েছি।',
    methodEmailInfo: 'আমরা আপনার নিবন্ধিত ইমেল ঠিকানায় পাসওয়ার্ড রিসেটের নির্দেশাবলী পাঠিয়েছি।',
  },
};

function ForgotPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang } = useLang();

  const [identity, setIdentity] = useState('');
  const [method, setMethod] = useState<'sms' | 'email' | null>(null);
  const [phone, setPhone] = useState('');
  const [maskedIdentity, setMaskedIdentity] = useState('');
  const [emailResetToken, setEmailResetToken] = useState('');

  // Password reset fields
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);

  const t = translations[lang];

  // If token is present in the URL, automatically transition to completion view
  useEffect(() => {
    const token = searchParams.get('token');
    const email = searchParams.get('email');
    if (token && email) {
      setMethod('email');
      setIdentity(email);
      setEmailResetToken(token);
    }
  }, [searchParams]);

  async function handleInitiate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!identity.trim()) {
      setError(lang === 'en' ? 'Please enter your email or phone number.' : 'অনুগ্রহ করে আপনার ইমেল বা ফোন নম্বর লিখুন।');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'initiate', identity: identity.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t.resetFail);

      setMethod(data.method);
      setSuccessMsg(t.successSend);
      setTimeout(() => setSuccessMsg(null), 3500);

      if (data.devOtp) setDevOtp(data.devOtp);
      if (data.devResetUrl) setDevResetUrl(data.devResetUrl);

      if (data.method === 'sms') {
        setPhone(data.phone);
        setMaskedIdentity(data.maskedPhone);
      } else {
        setMaskedIdentity(data.maskedEmail);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.resetFail);
    } finally {
      setLoading(false);
    }
  }

  async function handleComplete(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (newPassword.length < 6) {
      setError(lang === 'en' ? 'Password must be at least 6 characters.' : 'পাসওয়ার্ড অবশ্যই কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(t.passwordMismatch);
      return;
    }

    setLoading(true);
    try {
      const body: any = {
        action: 'complete',
        method,
        newPassword,
      };

      if (method === 'sms') {
        body.phone = phone;
        body.otp = otp.trim();
      } else {
        body.email = identity;
        body.token = emailResetToken;
      }

      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t.resetFail);

      setSuccessMsg(t.successReset);
      setTimeout(() => router.push('/login'), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.resetFail);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background Orbs */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full max-w-sm mx-auto relative z-10">
        {/* Logo */}
        <div className="flex justify-center items-center space-x-2 mb-6">
          <div className="p-2.5 bg-blue-600 rounded-xl shadow-lg shadow-blue-500/30">
            <Activity className="h-5 w-5 text-slate-900" />
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-900">
            Chamberly<span className="text-blue-600">Doctor</span>
          </span>
        </div>

        <div className="text-center mb-6">
          <h1 className="text-2xl font-extrabold text-slate-900">{t.title}</h1>
          <p className="text-xs text-slate-500 mt-1.5">{t.subtitle}</p>
        </div>

        {/* Card */}
        <div className="bg-white/95 backdrop-blur-xl py-7 px-5 rounded-2xl border border-slate-200 shadow-xl">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-start space-x-2 animate-fadeIn">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-600 flex items-start space-x-2 animate-fadeIn">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {method === null ? (
            /* PHASE 1: Initiate Reset Form */
            <form onSubmit={handleInitiate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  {t.identityLabel}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={identity}
                    onChange={(e) => setIdentity(e.target.value)}
                    placeholder={t.identityPlaceholder}
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all placeholder-[#94A3B8]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-3.5 px-4 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 transition-all shadow-lg shadow-blue-500/20"
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : t.sendReset}
              </button>
            </form>
          ) : method === 'sms' ? (
            /* PHASE 2a: Complete Reset using SMS OTP */
            <form onSubmit={handleComplete} className="space-y-4">
              <p className="text-xs text-[#475569] leading-normal text-center">
                {t.methodSmsInfo} <span className="font-bold text-slate-900 block mt-1">{maskedIdentity}</span>
              </p>

              {devOtp && (
                <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-700 flex items-center justify-between animate-fadeIn">
                  <span>OTP Code: <strong className="font-mono text-sm tracking-wider">{devOtp}</strong></span>
                  <button
                    type="button"
                    onClick={() => setOtp(devOtp)}
                    className="text-[11px] bg-blue-600 text-white font-medium px-2.5 py-1 rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
                  >
                    Auto-fill
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  {t.otpLabel}
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="• • • • • •"
                    className="w-full text-center tracking-[0.5em] font-mono text-base py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  {t.newPasswordLabel}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  {t.confirmPasswordLabel}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-3.5 px-4 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 transition-all shadow-lg shadow-blue-500/20"
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : t.submitReset}
              </button>

              <button
                type="button"
                onClick={() => setMethod(null)}
                className="w-full text-center text-xs text-slate-500 hover:text-slate-900 transition-colors pt-2 block"
              >
                ← Change Number / Email
              </button>
            </form>
          ) : (
            /* PHASE 2b: Complete Reset using Email Token */
            <form onSubmit={handleComplete} className="space-y-4">
              {emailResetToken ? (
                <>
                  <p className="text-xs text-[#475569] leading-normal text-center">
                    Resetting password for doctor account: <span className="font-bold text-slate-900 block mt-1">{identity}</span>
                  </p>

                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">
                      {t.newPasswordLabel}
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        type="password"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">
                      {t.confirmPasswordLabel}
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        type="password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex justify-center py-3.5 px-4 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 transition-all shadow-lg shadow-blue-500/20"
                  >
                    {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : t.submitReset}
                  </button>
                </>
              ) : (
                <div className="text-center py-4 space-y-4">
                  <p className="text-xs text-[#475569] leading-relaxed">
                    {t.methodEmailInfo} <span className="font-bold text-slate-900 block mt-1">{maskedIdentity}</span>
                  </p>
                  {devResetUrl ? (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 space-y-2 text-left">
                      <p className="font-bold text-slate-900 flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 inline" />
                        Verification Link Generated
                      </p>
                      <p className="text-[11px] text-slate-600">Click below to set your new password directly:</p>
                      <a
                        href={devResetUrl}
                        className="inline-block py-2 px-3 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
                      >
                        Proceed to Reset Password →
                      </a>
                    </div>
                  ) : (
                    <p className="text-[10px] text-slate-500 italic bg-[#F1F5F9] border border-slate-200 p-3 rounded-xl leading-relaxed">
                      Instructions have been sent to your email. Check your inbox and spam folder.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setMethod(null)}
                    className="w-full text-center text-xs text-slate-500 hover:text-slate-900 transition-colors pt-2 block"
                  >
                    ← Change Email / Number
                  </button>
                </div>
              )}
            </form>
          )}

          {/* Footer Back Link */}
          {method === null && (
            <div className="mt-6 border-t border-slate-200 pt-5 text-center">
              <Link href="/login" className="inline-flex items-center space-x-1.5 text-xs text-slate-500 hover:text-slate-900 transition-colors">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{t.backToLogin}</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-blue-500 animate-spin" />
      </div>
    }>
      <ForgotPasswordContent />
    </Suspense>
  );
}
