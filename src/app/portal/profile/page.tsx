'use client';

import React, { useState, useEffect } from 'react';
import { useLang } from '@/context/LanguageContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';
import { User, ShieldCheck, RefreshCw } from 'lucide-react';
import { FamilyMembers } from '@/components/portal/FamilyMembers';
import { ChangePassword } from '@/components/portal/ChangePassword';

const translations = {
  en: {
    profileTitle: 'Profile Settings',
    profileSubtitle: 'View and manage your patient profile details.',
    nameLabel: 'Full Name',
    ageLabel: 'Age (Years)',
    genderLabel: 'Gender',
    addressLabel: 'Address',
    saveBtn: 'Save Changes',
    saving: 'Saving...',
    updateSuccess: 'Profile updated successfully!',
    genderMale: 'Male',
    genderFemale: 'Female',
    genderOther: 'Other',
    phoneLabel: 'Phone Number (Verified)',
    emailLabel: 'Email Address',
  },
  bn: {
    profileTitle: 'প্রোফাইল সেটিংস',
    profileSubtitle: 'আপনার প্রোফাইল তথ্য দেখুন এবং পরিচালনা করুন।',
    nameLabel: 'পূর্ণ নাম',
    ageLabel: 'বয়স (বছর)',
    genderLabel: 'লিঙ্গ',
    addressLabel: 'ঠিকানা',
    saveBtn: 'সংরক্ষণ করুন',
    saving: 'সংরক্ষণ হচ্ছে...',
    updateSuccess: 'প্রোফাইল সফলভাবে আপডেট করা হয়েছে!',
    genderMale: 'পুরুষ',
    genderFemale: 'মহিলা',
    genderOther: 'অন্যান্য',
    phoneLabel: 'ফোন নম্বর (যাচাইকৃত)',
    emailLabel: 'ইমেইল অ্যাড্রেস',
  }
};

export default function ProfilePage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Profile Fields
  const [profileName, setProfileName] = useState('');
  const [profileAge, setProfileAge] = useState('');
  const [profileGender, setProfileGender] = useState('Male');
  const [profileAddress, setProfileAddress] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileEmail, setProfileEmail] = useState('');

  useEffect(() => {
    async function fetchProfile() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/portal/profile');
        if (!res.ok) throw new Error('Failed to load profile');
        const data = await res.json();
        if (data.profile) {
          setProfileName(data.profile.name || '');
          setProfileAge(data.profile.age != null ? String(data.profile.age) : '');
          setProfileGender(data.profile.gender || 'Male');
          setProfileAddress(data.profile.address || '');
          setProfilePhone(data.profile.phone || '');
          setProfileEmail(data.profile.email || '');
        }
      } catch {
        setError(lang === 'en' ? 'Failed to load profile details.' : 'প্রোফাইল তথ্য লোড করতে ব্যর্থ।');
      } finally {
        setLoading(false);
      }
    }
    fetchProfile();
  }, [lang]);

  
  const handleAgeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const engValue = formatDigitsByLanguage(e.target.value, 'en');
    if (/^\d*$/.test(engValue)) {
      setProfileAge(engValue);
    }
  };

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProfileSuccess(false);
    setError(null);
    
    const cleanName = profileName.trim();
    if (!cleanName) {
      setError(lang === 'en'
        ? 'Full name is required.'
        : 'পূর্ণ নাম অবশ্যই লিখতে হবে।');
      return;
    }
    
    setIsSaving(true);
    try {
      const res = await fetch('/api/portal/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          age: profileAge ? parseInt(profileAge) : null,
          gender: profileGender,
          address: profileAddress.trim(),
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to update profile');
      }
      setProfileSuccess(true);
      window.dispatchEvent(new Event('profileUpdated'));
      setTimeout(() => setProfileSuccess(false), 5000);
    } catch (err: any) {
      setError(err.message || 'Error updating profile');
    } finally {
      setIsSaving(false);
    }
  }

  if (loading && !profileName) {
    return (
      <div className="py-20 text-center flex flex-col items-center justify-center animate-in fade-in">
        <RefreshCw className="h-6 w-6 text-slate-600 animate-spin mb-3" />
        <span className="text-xs text-slate-700">{lang === 'bn' ? 'প্রোফাইল লোড হচ্ছে...' : 'Loading profile details...'}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Account Details Info */}
        <div className="glass-card rounded-2xl border border-slate-200 p-5 space-y-4 h-fit">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
            <div className="w-10 h-10 rounded-xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center">
              <User className="h-5 w-5 text-blue-400" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">{t.profileTitle}</h3>
              <span className="text-[10px] text-slate-600 font-semibold uppercase tracking-wider">Patient ID Account</span>
            </div>
          </div>

          <div className="space-y-3.5 text-xs">
            <div>
              <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block mb-1">{t.phoneLabel}</span>
              <div className="px-3 py-2 bg-slate-50 text-slate-600 border border-slate-200/60 rounded-xl font-mono break-all select-none cursor-not-allowed">
                {formatDigitsByLanguage(profilePhone, lang) || '—'}
              </div>
            </div>

            <div>
              <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block mb-1">{t.emailLabel}</span>
              <div className="px-3 py-2 bg-slate-50 text-slate-600 border border-slate-200/60 rounded-xl font-mono break-all select-none cursor-not-allowed">
                {profileEmail || '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Profile Edit Form */}
        <div className="lg:col-span-2">
          <div className="glass-card rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-6">
            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">{t.profileTitle}</h3>
                <p className="text-[11px] text-slate-450 mt-0.5 leading-relaxed">{t.profileSubtitle}</p>
              </div>

              {error && (
                <div className="p-3.5 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-400 font-bold">
                  {error}
                </div>
              )}

              {profileSuccess && (
                <div className="p-3.5 bg-emerald-950/40 border border-emerald-800/60 rounded-xl text-xs text-emerald-400 font-bold flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>{t.updateSuccess}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">{t.nameLabel}</label>
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder={lang === 'bn' ? 'উদাঃ জন ডো' : 'e.g. John Doe'}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all placeholder-[#94A3B8]"
                  />
                </div>
                
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">{t.ageLabel}</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatDigitsByLanguage(profileAge, lang)}
                    onChange={handleAgeChange}
                    placeholder={lang === 'bn' ? 'যেমন ২৮' : 'e.g. 28'}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all placeholder-[#94A3B8]"
                  />
                </div>
                
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">{t.genderLabel}</label>
                  <select
                    value={profileGender}
                    onChange={(e) => setProfileGender(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all appearance-none"
                  >
                    <option value="Male">{t.genderMale}</option>
                    <option value="Female">{t.genderFemale}</option>
                    <option value="Other">{t.genderOther}</option>
                  </select>
                </div>
                
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">{t.addressLabel}</label>
                  <input
                    type="text"
                    value={profileAddress}
                    onChange={(e) => setProfileAddress(e.target.value)}
                    placeholder={lang === 'bn' ? 'উদাঃ ঢাকা' : 'e.g. Dhaka'}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all placeholder-[#94A3B8]"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="w-full sm:w-auto px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:hover:bg-blue-600 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-blue-900/20 active:scale-95 flex items-center justify-center"
                >
                  {isSaving ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin mx-auto" />
                  ) : (
                    <span>{t.saveBtn}</span>
                  )}
                </button>
              </div>
            </form>
          </div>

          <ChangePassword />
          <FamilyMembers lang={lang} />
        </div>
      </div>
    </div>
  );
}
