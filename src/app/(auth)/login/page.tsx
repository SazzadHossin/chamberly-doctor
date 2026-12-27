'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, Activity, Loader2, ArrowRight, Globe, ChevronLeft } from 'lucide-react';

const translations = {
  en: {
    welcome: "Welcome back",
    subWelcome: "Manage your chamber and queue with ease",
    labelUsername: "Email or Phone number",
    placeholderUsername: "e.g. 01712345678 or doctor@email.com",
    labelPassword: "Password",
    placeholderPassword: "Enter your password",
    rememberMe: "Remember me",
    forgotPass: "Forgot password?",
    signInBtn: "Sign In",
    noAccount: "Don't have an account?",
    signUpLink: "Create an account",
    errorGeneric: "Login failed. Please try again.",
    termsCheck: "I agree to the ",
    termsLink: "Terms & Conditions",
    privacyLink: "Privacy Policy"
  },
  bn: {
    welcome: "স্বাগতম",
    subWelcome: "সহজেই আপনার চেম্বার ও রোগীদের সিরিয়াল পরিচালনা করুন",
    labelUsername: "ইমেল অথবা ফোন নম্বর",
    placeholderUsername: "যেমন: ০১৭১২৩৪৫৬৭৮ অথবা doctor@email.com",
    labelPassword: "পাসওয়ার্ড",
    placeholderPassword: "আপনার পাসওয়ার্ড লিখুন",
    rememberMe: "মনে রাখুন",
    forgotPass: "পাসওয়ার্ড ভুলে গেছেন?",
    signInBtn: "লগইন করুন",
    noAccount: "অ্যাকাউন্ট নেই?",
    signUpLink: "নতুন অ্যাকাউন্ট তৈরি করুন",
    errorGeneric: "লগইন ব্যর্থ হয়েছে। আবার চেষ্টা করুন।",
    termsCheck: "আমি একমত ",
    termsLink: "শর্তাবলী",
    privacyLink: "গোপনীয়তা নীতি"
  }
};

export default function LoginPage() {
  const router = useRouter();
  const [lang, setLang] = useState<'en' | 'bn'>('en');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const savedLang = localStorage.getItem('lang') as 'en' | 'bn';
    if (savedLang) {
      setLang(savedLang);
    }
  }, []);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleLanguage = () => {
    const nextLang = lang === 'en' ? 'bn' : 'en';
    setLang(nextLang);
    localStorage.setItem('lang', nextLang);
  };

  const t = translations[lang];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, rememberMe }),
      });

      const text = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(res.status === 404 ? 'Service endpoint loading. Please retry.' : t.errorGeneric);
      }

      if (!res.ok) {
        throw new Error(data.error || data.message || t.errorGeneric);
      }

      // Redirect based on user role
      const role = data.user.role;
      if (role === 'admin') {
        router.push('/admin');
      } else if (role === 'support_staff') {
        router.push('/staff');
      } else if (role === 'doctor' || role === 'assistant') {
        router.push('/dashboard');
      } else {
        router.push('/portal');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : t.errorGeneric;
      setError(errorMessage);
      setLoading(false);
    }
  };

  return (
    <div suppressHydrationWarning className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans relative overflow-hidden bg-grid-pattern">
      {/* Ambient background glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[60vw] h-[60vw] rounded-full bg-blue-500/10 blur-[130px] pointer-events-none z-0" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-indigo-500/10 blur-[130px] pointer-events-none z-0" />

      <div className="absolute top-4 left-4 z-50">
        {/* Back to Home */}
        <Link
          href="/"
          className="flex items-center space-x-1 text-xs font-semibold bg-white/80 hover:bg-slate-50 text-black font-medium hover:text-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-200 transition-colors"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>{lang === 'en' ? 'Back to Home' : 'হোম পেজে ফিরুন'}</span>
        </Link>
      </div>

      <div className="absolute top-4 right-4 z-50">
        {/* Language Selector */}
        <button
          onClick={toggleLanguage}
          className="flex items-center space-x-1 text-xs font-semibold bg-white/80 hover:bg-slate-50 text-black font-medium hover:text-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-200 transition-colors"
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
        </button>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="flex justify-center items-center space-x-2">
          <div className="p-2.5 bg-blue-600 rounded-xl shadow-lg shadow-blue-500/30 animate-pulse">
            <Activity className="h-6 w-6 text-white" />
          </div>
          <span className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Chamberly<span className="text-blue-600">Doctor</span>
          </span>
        </div>
        <h2 className="mt-6 text-center text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          {t.welcome}
        </h2>
        <p className="mt-2 text-center text-xs sm:text-sm text-black font-medium max-w-xs mx-auto">
          {t.subWelcome}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="bg-white/95 backdrop-blur-xl py-8 px-6 sm:px-10 shadow-xl rounded-2xl border border-slate-200">
          <form className="space-y-6" onSubmit={handleSubmit}>
            {error && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 text-center animate-shake">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="username" className="block text-xs sm:text-sm font-medium text-black font-semibold">
                {t.labelUsername}
              </label>
              <div className="mt-1">
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t.placeholderUsername}
                  className="appearance-none block w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/80 transition-all text-xs sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs sm:text-sm font-medium text-black font-semibold">
                {t.labelPassword}
              </label>
              <div className="mt-1 relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.placeholderPassword}
                  className="appearance-none block w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/80 transition-all text-xs sm:text-sm pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-black font-medium hover:text-slate-700 transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 sm:h-5 w-4 sm:w-5" /> : <Eye className="h-4 sm:h-5 w-4 sm:w-5" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] sm:text-xs">
              <div className="flex items-center">
                <input
                  id="rememberMe"
                  name="rememberMe"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500/40 border-slate-200 rounded bg-white"
                />
                <label htmlFor="rememberMe" className="ml-2 block text-slate-600 font-medium">
                  {t.rememberMe}
                </label>
              </div>

              <Link href="/forgot-password" className="font-medium text-blue-500 hover:text-blue-400 transition-colors">
                {t.forgotPass}
              </Link>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-3 sm:py-3.5 px-4 border border-transparent rounded-xl shadow-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500/60 transition-all disabled:opacity-50 disabled:cursor-not-allowed group"
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-white" />
                ) : (
                  <span className="flex items-center justify-center space-x-1.5">
                    <span>{t.signInBtn}</span>
                    <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </span>
                )}
              </button>
            </div>
          </form>

          <div className="mt-8 border-t border-slate-200 pt-6 text-center text-xs text-black font-medium">
            {t.noAccount}{' '}
            <Link href="/register-patient" className="font-medium text-blue-500 hover:text-blue-400 transition-colors text-xs sm:text-sm ml-1">
              {t.signUpLink}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
