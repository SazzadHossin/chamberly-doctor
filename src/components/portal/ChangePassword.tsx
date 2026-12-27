'use client';

import React, { useState } from 'react';
import { Lock, RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';
import { useLang } from '@/context/LanguageContext';

export function ChangePassword() {
  const { lang } = useLang();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const t = {
    en: {
      title: 'Change Password',
      subtitle: 'Ensure your account is using a long, random password to stay secure.',
      currentLabel: 'Current Password',
      newLabel: 'New Password',
      confirmLabel: 'Confirm New Password',
      saveBtn: 'Update Password',
      mismatch: 'New passwords do not match.',
      success: 'Password updated successfully.',
      required: 'All fields are required.',
    },
    bn: {
      title: 'পাসওয়ার্ড পরিবর্তন',
      subtitle: 'নিরাপদ থাকার জন্য একটি নতুন এবং শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।',
      currentLabel: 'বর্তমান পাসওয়ার্ড',
      newLabel: 'নতুন পাসওয়ার্ড',
      confirmLabel: 'নতুন পাসওয়ার্ড নিশ্চিত করুন',
      saveBtn: 'পাসওয়ার্ড আপডেট করুন',
      mismatch: 'নতুন পাসওয়ার্ড দুটি মিলছে না।',
      success: 'পাসওয়ার্ড সফলভাবে আপডেট করা হয়েছে।',
      required: 'সবগুলো ফিল্ড পূরণ করা আবশ্যক।',
    }
  }[lang];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError(t.required);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(t.mismatch);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/portal/profile/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to update password');
      }

      setSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setSuccess(false), 5000);
    } catch (err: any) {
      setError(err.message || 'Error updating password');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass-card rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-6 mt-6">
      <div>
        <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
          <Lock className="h-4 w-4 text-amber-500" />
          {t.title}
        </h3>
        <p className="text-[11px] text-slate-450 mt-0.5 leading-relaxed">{t.subtitle}</p>
      </div>

      {error && (
        <div className="p-3.5 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-400 font-bold flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-3.5 bg-emerald-950/40 border border-emerald-800/60 rounded-xl text-xs text-emerald-400 font-bold flex items-center gap-2">
          <CheckCircle className="h-4 w-4 shrink-0" />
          <span>{t.success}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-700 mb-1.5">{t.currentLabel}</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/50 transition-all"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1.5">{t.newLabel}</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/50 transition-all"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1.5">{t.confirmLabel}</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/50 transition-all"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-5 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:hover:bg-slate-900 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-slate-900/20 active:scale-95 flex items-center justify-center gap-2"
          >
            {loading ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin mx-auto" />
            ) : (
              <span>{t.saveBtn}</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
