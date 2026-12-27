'use client';

import React, { useState, useEffect } from 'react';
import { useLang } from '@/context/LanguageContext';
import {
  User,
  Shield,
  KeyRound,
  Mail,
  Phone,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Save,
  Loader2,
  Calendar,
  Lock,
  Sparkles,
  ShieldCheck,
  Activity,
} from 'lucide-react';

const translations = {
  en: {
    pageTitle: 'Admin Profile & Security',
    pageSubtitle: 'Manage your personal admin account information and update password credentials.',
    roleBadgeAdmin: 'Super Administrator',
    roleBadgeStaff: 'Support Staff',
    statusActive: 'Active Account',
    accountOverview: 'Account Overview',
    profileDetails: 'Personal Information',
    securitySection: 'Security & Password',
    nameLabel: 'Full Name',
    namePlaceholder: 'Enter your full name',
    emailLabel: 'Email Address',
    emailPlaceholder: 'admin@example.com',
    phoneLabel: 'Mobile Phone',
    phonePlaceholder: '01700000000',
    saveProfileBtn: 'Save Changes',
    saving: 'Saving...',
    currentPasswordLabel: 'Current Password',
    currentPasswordPlaceholder: 'Enter current password',
    newPasswordLabel: 'New Password',
    newPasswordPlaceholder: 'At least 6 characters',
    confirmPasswordLabel: 'Confirm New Password',
    confirmPasswordPlaceholder: 'Re-type new password',
    updatePasswordBtn: 'Update Password',
    updatingPassword: 'Updating Password...',
    passwordMatch: 'Passwords match',
    passwordMismatch: 'Passwords do not match',
    passwordMinLength: 'Minimum 6 characters required',
    createdDateLabel: 'Member Since',
    userIdLabel: 'User ID',
    securityTipsTitle: 'Security Best Practices',
    tip1: 'Use a strong password with a mix of letters, numbers, and symbols.',
    tip2: 'Never share your administrative credentials with unauthorized personnel.',
    tip3: 'All password changes and profile modifications are recorded in the system audit logs.',
    copySuccess: 'Copied ID!',
    systemStats: 'System Access Overview',
    totalDoctors: 'Managed Doctors',
    totalChambers: 'Active Chambers',
    totalPatients: 'Registered Patients',
  },
  bn: {
    pageTitle: 'অ্যাডমিন প্রোফাইল ও নিরাপত্তা',
    pageSubtitle: 'আপনার অ্যাডমিন অ্যাকাউন্ট তথ্য পরিচালনা করুন এবং পাসওয়ার্ড পরিবর্তন করুন।',
    roleBadgeAdmin: 'সুপার অ্যাডমিনিস্ট্রেটর',
    roleBadgeStaff: 'সাপোর্ট স্টাফ',
    statusActive: 'সক্রিয় অ্যাকাউন্ট',
    accountOverview: 'অ্যাকাউন্ট ওভারভিউ',
    profileDetails: 'ব্যক্তিগত তথ্য',
    securitySection: 'নিরাপত্তা ও পাসওয়ার্ড',
    nameLabel: 'পূর্ণ নাম',
    namePlaceholder: 'আপনার পূর্ণ নাম লিখুন',
    emailLabel: 'ইমেইল অ্যাড্রেস',
    emailPlaceholder: 'admin@example.com',
    phoneLabel: 'মোবাইল ফোন',
    phonePlaceholder: '০১৭১২৩৪৫৬৭৮',
    saveProfileBtn: 'পরিবর্তন সংরক্ষণ করুন',
    saving: 'সংরক্ষণ হচ্ছে...',
    currentPasswordLabel: 'বর্তমান পাসওয়ার্ড',
    currentPasswordPlaceholder: 'বর্তমান পাসওয়ার্ড দিন',
    newPasswordLabel: 'নতুন পাসওয়ার্ড',
    newPasswordPlaceholder: 'কমপক্ষে ৬ অক্ষর',
    confirmPasswordLabel: 'নতুন পাসওয়ার্ড নিশ্চিত করুন',
    confirmPasswordPlaceholder: 'নতুন পাসওয়ার্ড পুনরায় লিখুন',
    updatePasswordBtn: 'পাসওয়ার্ড আপডেট করুন',
    updatingPassword: 'পাসওয়ার্ড আপডেট হচ্ছে...',
    passwordMatch: 'পাসওয়ার্ড দুটি মিলেছে',
    passwordMismatch: 'পাসওয়ার্ড দুটি মেলেনি',
    passwordMinLength: 'কমপক্ষে ৬ অক্ষর আবশ্যক',
    createdDateLabel: 'অ্যাকাউন্ট খোলার তারিখ',
    userIdLabel: 'ইউজার আইডি',
    securityTipsTitle: 'নিরাপত্তা সংক্রান্ত নির্দেশনা',
    tip1: 'অক্ষর, সংখ্যা এবং প্রতীকের সমন্বয়ে শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।',
    tip2: 'আপনার অ্যাডমিন লগইন তথ্য কখনো কারো সাথে শেয়ার করবেন না।',
    tip3: 'সকল পাসওয়ার্ড ও প্রোফাইল পরিবর্তন সিস্টেম অডিট লগে রেকর্ড করা হয়।',
    copySuccess: 'আইডি কপি হয়েছে!',
    systemStats: 'সিস্টেম অ্যাক্সেস ওভারভিউ',
    totalDoctors: 'নিবন্ধিত ডাক্তার',
    totalChambers: 'সক্রিয় চেম্বার',
    totalPatients: 'নিবন্ধিত পেশেন্ট',
  },
};

interface AdminProfile {
  id: string;
  full_name: string | null;
  email: string | null;
  mobile: string;
  role: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface MetaStats {
  totalDoctors: number;
  totalPatients: number;
  totalChambers: number;
}

export default function AdminProfilePage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [meta, setMeta] = useState<MetaStats | null>(null);

  // Profile Form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState<string | null>(null);
  const [profileErrorMsg, setProfileErrorMsg] = useState<string | null>(null);

  // Password Form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordSuccessMsg, setPasswordSuccessMsg] = useState<string | null>(null);
  const [passwordErrorMsg, setPasswordErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchProfile();
  }, []);

  async function fetchProfile() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/profile');
      if (!res.ok) throw new Error('Failed to load profile');
      const data = await res.json();
      if (data.profile) {
        setProfile(data.profile);
        setFullName(data.profile.full_name || '');
        setEmail(data.profile.email || '');
        setMobile(data.profile.mobile || '');
      }
      if (data.meta) {
        setMeta(data.meta);
      }
    } catch (err) {
      console.error('Profile fetch error:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileErrorMsg(null);
    setProfileSuccessMsg(null);

    try {
      const res = await fetch('/api/admin/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          email,
          mobile,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update profile.');

      setProfileSuccessMsg(lang === 'en' ? 'Profile details updated successfully!' : 'প্রোফাইল তথ্য সফলভাবে আপডেট হয়েছে!');
      if (data.profile) {
        setProfile(data.profile);
      }
      setTimeout(() => setProfileSuccessMsg(null), 4000);
    } catch (err: any) {
      setProfileErrorMsg(err.message || 'Error updating profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPasswordErrorMsg(null);
    setPasswordSuccessMsg(null);

    if (newPassword.length < 6) {
      setPasswordErrorMsg(t.passwordMinLength);
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordErrorMsg(t.passwordMismatch);
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/admin/profile/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update password.');

      setPasswordSuccessMsg(lang === 'en' ? 'Password updated successfully!' : 'পাসওয়ার্ড সফলভাবে আপডেট করা হয়েছে!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordSuccessMsg(null), 5000);
    } catch (err: any) {
      setPasswordErrorMsg(err.message || 'Error updating password.');
    } finally {
      setSavingPassword(false);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-3">
        <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
        <p className="text-xs text-slate-500 font-medium">Loading profile details...</p>
      </div>
    );
  }

  const roleTitle = profile?.role === 'admin' ? t.roleBadgeAdmin : t.roleBadgeStaff;
  const initials = (profile?.full_name || profile?.email || 'Admin')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* ── Page Header ────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Shield className="h-6 w-6 text-purple-600" />
            <span>{t.pageTitle}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">{t.pageSubtitle}</p>
        </div>

        {/* Status Pill */}
        <div className="flex items-center gap-2 self-start sm:self-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            {t.statusActive}
          </span>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 shadow-sm">
            <Sparkles className="h-3.5 w-3.5 text-purple-600" />
            {roleTitle}
          </span>
        </div>
      </div>

      {/* ── Top Hero Card ───────────────────────────────────────────── */}
      <div className="bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden border border-slate-800">
        <div className="absolute right-0 top-0 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-xl font-bold text-white shadow-lg shadow-purple-500/30 border border-white/20">
              {initials}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-white">{profile?.full_name || 'System Administrator'}</h2>
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
              </div>
              <p className="text-xs text-purple-200/80 mt-0.5">{profile?.email || 'admin@chamberly.doctor'}</p>
              <div className="flex flex-wrap items-center gap-4 mt-2 text-[11px] text-slate-300">
                <span className="flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  {profile?.mobile}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  {t.createdDateLabel}: {profile?.created_at ? new Date(profile.created_at).toLocaleDateString(lang === 'en' ? 'en-US' : 'bn-BD', { year: 'numeric', month: 'short', day: 'numeric' }) : 'N/A'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── System Access Stats Bar (for Admins) ─────────────────────── */}
      {meta && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-medium">{t.totalDoctors}</p>
              <p className="text-xl font-bold text-slate-900 mt-1">{meta.totalDoctors}</p>
            </div>
            <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
              <Activity className="h-5 w-5" />
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-medium">{t.totalChambers}</p>
              <p className="text-xl font-bold text-slate-900 mt-1">{meta.totalChambers}</p>
            </div>
            <div className="p-2.5 bg-purple-50 text-purple-600 rounded-xl">
              <Shield className="h-5 w-5" />
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-medium">{t.totalPatients}</p>
              <p className="text-xl font-bold text-slate-900 mt-1">{meta.totalPatients}</p>
            </div>
            <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
              <User className="h-5 w-5" />
            </div>
          </div>
        </div>
      )}

      {/* ── Main Content Grid (Profile Edit & Password Change) ──────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* ── CARD 1: Personal Info Form ─────────────────────────────── */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">{t.profileDetails}</h3>
              <p className="text-xs text-slate-500">Update your primary contact info</p>
            </div>
          </div>

          {profileErrorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{profileErrorMsg}</span>
            </div>
          )}
          {profileSuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-600 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{profileSuccessMsg}</span>
            </div>
          )}

          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.nameLabel}
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t.namePlaceholder}
                  className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.emailLabel}
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.emailPlaceholder}
                  className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.phoneLabel}
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder={t.phonePlaceholder}
                  className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:bg-white transition-all font-mono"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 active:bg-blue-700 transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50"
              >
                {savingProfile ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{t.saving}</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>{t.saveProfileBtn}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* ── CARD 2: Password Change Form ───────────────────────────── */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <div className="p-2 bg-purple-50 text-purple-600 rounded-xl">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">{t.securitySection}</h3>
              <p className="text-xs text-slate-500">Safely change your login password</p>
            </div>
          </div>

          {passwordErrorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{passwordErrorMsg}</span>
            </div>
          )}
          {passwordSuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-600 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{passwordSuccessMsg}</span>
            </div>
          )}

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            {/* Current Password */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.currentPasswordLabel}
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type={showCurrentPassword ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={t.currentPasswordPlaceholder}
                  className="w-full pl-9 pr-10 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:bg-white transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* New Password */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.newPasswordLabel}
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t.newPasswordPlaceholder}
                  className="w-full pl-9 pr-10 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:bg-white transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {/* Password strength hints */}
              {newPassword && (
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        newPassword.length < 6
                          ? 'w-1/4 bg-red-500'
                          : newPassword.length < 10
                          ? 'w-2/3 bg-amber-500'
                          : 'w-full bg-emerald-500'
                      }`}
                    />
                  </div>
                  <span className="text-[10px] text-slate-500">
                    {newPassword.length < 6 ? 'Too short' : newPassword.length < 10 ? 'Good' : 'Strong'}
                  </span>
                </div>
              )}
            </div>

            {/* Confirm New Password */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.confirmPasswordLabel}
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t.confirmPasswordPlaceholder}
                  className="w-full pl-9 pr-10 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:bg-white transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {confirmPassword && (
                <p className={`text-[11px] mt-1 flex items-center gap-1 ${newPassword === confirmPassword ? 'text-emerald-600' : 'text-red-500'}`}>
                  {newPassword === confirmPassword ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t.passwordMatch}
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-3.5 w-3.5" />
                      {t.passwordMismatch}
                    </>
                  )}
                </p>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingPassword || (!!confirmPassword && newPassword !== confirmPassword)}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs sm:text-sm font-semibold text-white bg-purple-600 hover:bg-purple-500 active:bg-purple-700 transition-all shadow-lg shadow-purple-500/20 disabled:opacity-50"
              >
                {savingPassword ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{t.updatingPassword}</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4" />
                    <span>{t.updatePasswordBtn}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* ── CARD 3: Security & Audit Advice ─────────────────────────── */}
      <div className="bg-slate-100/70 rounded-2xl border border-slate-200 p-5">
        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-purple-600" />
          {t.securityTipsTitle}
        </h4>
        <ul className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600">
          <li className="flex items-start gap-2 bg-white p-3 rounded-xl border border-slate-200">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-1.5 shrink-0" />
            <span>{t.tip1}</span>
          </li>
          <li className="flex items-start gap-2 bg-white p-3 rounded-xl border border-slate-200">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-1.5 shrink-0" />
            <span>{t.tip2}</span>
          </li>
          <li className="flex items-start gap-2 bg-white p-3 rounded-xl border border-slate-200">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-1.5 shrink-0" />
            <span>{t.tip3}</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
