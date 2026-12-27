'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Activity,
  Loader2,
  ShieldAlert,
  Globe,
  Lock,
  Mail,
  Phone,
  User,
  ChevronLeft,
  CheckCircle2,
} from 'lucide-react';

export default function PatientRegisterPage() {
  const router = useRouter();
  const [lang, setLang] = useState<'en' | 'bn'>('en');

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [gender, setGender] = useState('male');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const toggleLanguage = () => {
    setLang((prev) => (prev === 'en' ? 'bn' : 'en'));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/register-patient', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          phone,
          email: email || null,
          password,
          gender,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Registration failed');
      }

      setSuccess(true);
      setTimeout(() => {
        router.push('/login');
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans relative">
      {/* Top Header Controls */}
      <div className="absolute top-5 left-5 z-50">
        <Link
          href="/"
          className="flex items-center space-x-1.5 text-xs font-bold bg-white text-slate-700 hover:text-blue-600 px-3 py-2 rounded-xl border border-slate-200 shadow-xs transition-all"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>{lang === 'en' ? 'Back to Home' : 'হোম পেজে ফিরুন'}</span>
        </Link>
      </div>

      <div className="absolute top-5 right-5 z-50">
        <button
          onClick={toggleLanguage}
          className="flex items-center space-x-1 text-xs font-bold bg-white text-slate-700 px-3 py-2 rounded-xl border border-slate-200 shadow-xs hover:bg-slate-50 transition-all"
        >
          <Globe className="h-3.5 w-3.5 text-blue-600" />
          <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
        </button>
      </div>

      {/* Main Container */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center items-center space-x-2.5">
          <div className="p-2.5 bg-blue-600 rounded-xl shadow-md shadow-blue-500/20">
            <Activity className="h-5 w-5 text-white" />
          </div>
          <span className="text-2xl font-black tracking-tight text-slate-900">
            Chamberly<span className="text-blue-600">Doctor</span>
          </span>
        </div>

        <h2 className="mt-4 text-center text-2xl font-extrabold text-slate-900">
          {lang === 'en' ? 'Create Patient Account' : 'রোগী অ্যাকাউন্ট তৈরি করুন'}
        </h2>
        <p className="mt-1 text-center text-xs text-slate-500">
          {lang === 'en'
            ? 'Book appointments and track your live queue'
            : 'সহজে সিরিয়াল বুক করুন এবং লাইভ কিউ দেখুন'}
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="bg-white py-8 px-6 sm:px-10 shadow-xl rounded-3xl border border-slate-200">
          {error && (
            <div className="mb-4 p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs font-semibold text-red-700 flex items-center space-x-2">
              <ShieldAlert className="h-4 w-4 text-red-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs font-semibold text-emerald-700 flex items-center space-x-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                {lang === 'en'
                  ? 'Registration successful! Redirecting to login...'
                  : 'রেজিস্ট্রেশন সফল হয়েছে! লগইন পেজে নিয়ে যাওয়া হচ্ছে...'}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {lang === 'en' ? 'Full Name' : 'পূর্ণ নাম'}
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={lang === 'en' ? 'e.g. Md. Rahim Uddin' : 'যেমন: মোঃ রহিম উদ্দিন'}
                  className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {lang === 'en' ? 'Mobile Number (Required)' : 'মোবাইল নম্বর (আবশ্যক)'}
              </label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +8801712345678"
                  className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {lang === 'en' ? 'Email Address (Optional)' : 'ইমেল ঠিকানা (ঐচ্ছিক)'}
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. rahim@gmail.com"
                  className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {lang === 'en' ? 'Gender' : 'লিঙ্গ'}
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white transition-all"
              >
                <option value="male">{lang === 'en' ? 'Male' : 'পুরুষ'}</option>
                <option value="female">{lang === 'en' ? 'Female' : 'মহিলা'}</option>
                <option value="other">{lang === 'en' ? 'Other' : 'অন্যান্য'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {lang === 'en' ? 'Password' : 'পাসওয়ার্ড'}
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div className="flex items-start pb-2">
              <input
                id="terms"
                name="terms"
                type="checkbox"
                required
                className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500/40 border-slate-200 rounded bg-white"
              />
              <label htmlFor="terms" className="ml-2 block text-slate-600 font-medium text-xs">
                {lang === 'en' ? 'I agree to the ' : 'আমি একমত '}
                <Link href="/terms" className="text-blue-500 hover:underline">{lang === 'en' ? 'Terms & Conditions' : 'শর্তাবলী'}</Link>
                {lang === 'en' ? ' and ' : ' ও '}
                <Link href="/privacy" className="text-blue-500 hover:underline">{lang === 'en' ? 'Privacy Policy' : 'গোপনীয়তা নীতি'}</Link>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-3.5 px-4 border border-transparent rounded-xl shadow-md text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none transition-all disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <span>{lang === 'en' ? 'Register Account' : 'রেজিস্ট্রেশন করুন'}</span>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
            {lang === 'en' ? 'Already have an account?' : 'ইতিমধ্যে অ্যাকাউন্ট আছে?'}{' '}
            <Link href="/login" className="font-bold text-blue-600 hover:underline ml-1">
              {lang === 'en' ? 'Sign In' : 'লগইন করুন'}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
