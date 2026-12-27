'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Phone,
  Mail,
  MessageSquare,
  ArrowLeft,
  ShieldCheck,
  Activity,
  User,
  Lock,
  Stethoscope,
  Building2,
  FileText,
  Upload,
  Loader2,
  CheckCircle2,
  ShieldAlert
} from 'lucide-react';

const ADMIN_PHONE = process.env.NEXT_PUBLIC_ADMIN_PHONE || '';
const ADMIN_EMAIL = process.env.NEXT_PUBLIC_ADMIN_EMAIL || '';
const WHATSAPP_LINK = `https://wa.me/${process.env.NEXT_PUBLIC_ADMIN_WHATSAPP || ''}`;

const translations = {
  en: {
    back: 'Back to Home',
    title: 'Doctor Registration & Setup',
    subtitle: 'Register your account to manage your chambers and queues. All profiles are manually verified by our team.',
    contactAdmin: 'Need Help? Contact Admin',
    whatsapp: 'WhatsApp',
    whatsappDesc: 'Fastest response time',
    call: 'Phone Call',
    callDesc: 'Direct line to Sazzad Hossin',
    email: 'Email Us',
    emailDesc: 'For general inquiries',
    securityNote: 'Your BMDC registration number and NID will be verified before activation.',
    formTitle: 'Start Your Free Trial',
    fullName: 'Full Name (English)',
    placeholderName: 'e.g. Dr. Abdur Rahim',
    emailLabel: 'Email Address (optional)',
    placeholderEmail: 'doctor@example.com',
    phoneLabel: 'Phone Number (Required)',
    placeholderPhone: 'e.g. 01712345678',
    passwordLabel: 'Password',
    placeholderPassword: 'Minimum 6 characters',
    specialtyLabel: 'Specialty',
    placeholderSpecialty: 'e.g. Medicine, Cardiology',
    bmdcLabel: 'BMDC Registration Number',
    placeholderBmdc: 'e.g. A-12345',
    chamberNameLabel: 'Main Chamber Name',
    placeholderChamberName: 'e.g. Labaid Dhanmondi',
    chamberAddressLabel: 'Chamber Address',
    placeholderChamberAddress: 'e.g. House 1, Road 2, Dhanmondi',
    nidUpload: 'Upload NID Image (Required)',
    bmdcUpload: 'Upload BMDC Certificate (Required)',
    sendOtpBtn: 'Send Verification OTP',
    verifyRegBtn: 'Verify & Register',
    uploading: 'Uploading...',
    successMsg: 'Registration successful! Your account is pending verification.',
  },
  bn: {
    back: 'হোম পেজে ফিরে যান',
    title: 'ডাক্তার রেজিস্ট্রেশন ও সেটআপ',
    subtitle: 'চেম্বার এবং সিরিয়াল পরিচালনা করতে অ্যাকাউন্ট তৈরি করুন। সকল প্রোফাইল আমাদের টিম দ্বারা ভেরিফাই করা হয়।',
    contactAdmin: 'সাহায্য প্রয়োজন? অ্যাডমিনের সাথে যোগাযোগ করুন',
    whatsapp: 'হোয়াটসঅ্যাপ',
    whatsappDesc: 'সবচেয়ে দ্রুত উত্তর',
    call: 'ফোন কল',
    callDesc: 'সরাসরি কল করুন',
    email: 'ইমেইল করুন',
    emailDesc: 'যেকোনো জিজ্ঞাসার জন্য',
    securityNote: 'অ্যাকাউন্ট অ্যাক্টিভ করার আগে আপনার BMDC নম্বর ও NID যাচাই করা হবে।',
    formTitle: 'ফ্রি ট্রায়াল শুরু করুন',
    fullName: 'পূর্ণ নাম (ইংরেজি)',
    placeholderName: 'যেমন: Dr. Abdur Rahim',
    emailLabel: 'ইমেল ঠিকানা (ঐচ্ছিক)',
    placeholderEmail: 'doctor@example.com',
    phoneLabel: 'ফোন নম্বর (বাধ্যতামূলক)',
    placeholderPhone: 'যেমন: ০১৭১২৩৪৫৬৭৮',
    passwordLabel: 'পাসওয়ার্ড',
    placeholderPassword: 'নূন্যতম ৬টি অক্ষর',
    specialtyLabel: 'বিশেষজ্ঞতা (Specialty)',
    placeholderSpecialty: 'যেমন: Medicine, Cardiology',
    bmdcLabel: 'BMDC রেজিস্ট্রেশন নম্বর',
    placeholderBmdc: 'যেমন: A-12345',
    chamberNameLabel: 'প্রধান চেম্বারের নাম',
    placeholderChamberName: 'যেমন: Labaid Dhanmondi',
    chamberAddressLabel: 'চেম্বারের ঠিকানা',
    placeholderChamberAddress: 'যেমন: House 1, Road 2, Dhanmondi',
    nidUpload: 'NID এর ছবি আপলোড করুন (বাধ্যতামূলক)',
    bmdcUpload: 'BMDC সার্টিফিকেটের ছবি আপলোড করুন (বাধ্যতামূলক)',
    sendOtpBtn: 'ভেরিফিকেশন OTP পাঠান',
    verifyRegBtn: 'যাচাই করুন ও রেজিস্ট্রেশন সম্পন্ন করুন',
    uploading: 'আপলোড হচ্ছে...',
    successMsg: 'রেজিস্ট্রেশন সফল হয়েছে! আপনার অ্যাকাউন্টটি যাচাইয়ের অপেক্ষায় আছে।',
  },
};

export default function ClaimPage() {
  const router = useRouter();
  const [lang, setLang] = useState<'en' | 'bn'>('en');

  // Form states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [bmdcNumber, setBmdcNumber] = useState('');
  const [chamberName, setChamberName] = useState('');
  const [chamberAddress, setChamberAddress] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  // File states
  const [nidFile, setNidFile] = useState<File | null>(null);
  const [bmdcFile, setBmdcFile] = useState<File | null>(null);

  // OTP states
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);

  // Submission states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('chamberly_lang') as 'en' | 'bn';
    if (saved) setLang(saved);
  }, []);

  const t = translations[lang];

  async function uploadFile(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body: formData });
    if (!res.ok) throw new Error('File upload failed');
    const data = await res.json();
    return data.fileUrl;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!fullName.trim() || !phone.trim() || !password.trim() || !specialty.trim() || !bmdcNumber.trim() || !chamberName.trim() || !chamberAddress.trim()) {
      setError(lang === 'en' ? 'Please fill in all required fields.' : 'দয়া করে সব প্রয়োজনীয় তথ্য দিন।');
      return;
    }

    if (!termsAccepted) {
      setError(lang === 'en' ? 'You must accept the Terms and Conditions.' : 'আপনাকে শর্তাবলী মেনে নিতে হবে।');
      return;
    }

    if (!nidFile || !bmdcFile) {
      setError(lang === 'en' ? 'Both NID and BMDC Certificate files are required.' : 'NID এবং BMDC সার্টিফিকেট আপলোড করা বাধ্যতামূলক।');
      return;
    }

    if (!otpSent) {
      setSendingOtp(true);
      try {
        const res = await fetch('/api/auth/send-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: phone.trim() }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to send OTP');
        setOtpSent(true);
        setSuccessMsg(lang === 'en' ? 'Verification OTP sent to your phone!' : 'আপনার ফোনে ভেরিফিকেশন OTP পাঠানো হয়েছে!');
        setTimeout(() => setSuccessMsg(null), 3000);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to send OTP');
      } finally {
        setSendingOtp(false);
      }
    } else {
      if (otp.trim().length !== 6) {
        setError(lang === 'en' ? 'OTP must be exactly 6 digits.' : 'OTP অবশ্যই ৬ ডিজিটের হতে হবে।');
        return;
      }

      setLoading(true);
      try {
        // First upload both files
        const nidUrl = await uploadFile(nidFile);
        const bmdcUrl = await uploadFile(bmdcFile);

        // Submit form
        const res = await fetch('/api/auth/register-doctor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password,
            specialty: specialty.trim(),
            bmdcRegNumber: bmdcNumber.trim(),
            bmdcNumber: bmdcNumber.trim(),
            chamberName: chamberName.trim(),
            chamberAddress: chamberAddress.trim(),
            nidUrl,
            bmdcUrl,
            otp: otp.trim(),
            termsAccepted,
          }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Registration failed');
        setSuccessMsg(t.successMsg);
        setTimeout(() => router.push('/login'), 3000);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Registration failed');
      } finally {
        setLoading(false);
      }
    }
  }

  return (
    <div className="min-h-screen bg-[#020617] text-slate-900 font-sans flex flex-col relative overflow-clip bg-grid-pattern">
      {/* Ambient blobs */}
      <div className="absolute top-[-15%] left-[-15%] w-[80vw] h-[80vw] rounded-full bg-blue-500/8 blur-[140px] pointer-events-none z-0" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50vw] h-[50vw] rounded-full bg-indigo-500/8 blur-[100px] pointer-events-none z-0" />

      {/* ── Navbar ── */}
      <header className="border-b border-slate-200 bg-slate-50/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 sm:p-2 bg-blue-600 rounded-lg shadow-md shadow-blue-500/20">
              <Activity className="h-4 w-4 sm:h-5 sm:w-5 text-slate-900" />
            </div>
            <span className="text-base sm:text-xl font-bold tracking-tight">
              Chamberly<span className="text-blue-500">Doctor</span>
            </span>
          </div>

          <Link
            href="/"
            className="flex items-center space-x-2 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 transition-colors bg-slate-50 hover:bg-slate-50 px-3 py-2 rounded-lg border border-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">{t.back}</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-start relative z-10 px-4 py-12">
        <div className="w-full max-w-2xl">
          
          <div className="text-center mb-10 animate-fade-in-up">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-500/10 border border-blue-500/20 mb-6">
              <ShieldCheck className="h-8 w-8 text-blue-400" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mb-4 tracking-tight">
              {t.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-500 max-w-lg mx-auto leading-relaxed">
              {t.subtitle}
            </p>
          </div>

          {/* Contact Cards */}
          <div className="mb-10">
            <h2 className="text-lg font-bold text-slate-700 text-center mb-4">{t.contactAdmin}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center justify-center p-4 bg-slate-50/40 hover:bg-emerald-500/10 border border-slate-200 hover:border-emerald-500/50 rounded-2xl transition-all group">
                <MessageSquare className="h-5 w-5 text-emerald-400 mb-2 group-hover:scale-110 transition-transform" />
                <h3 className="font-bold text-slate-900 text-xs mb-1">{t.whatsapp}</h3>
              </a>
              <a href={`tel:${ADMIN_PHONE}`} className="flex flex-col items-center justify-center p-4 bg-slate-50/40 hover:bg-blue-500/10 border border-slate-200 hover:border-blue-500/50 rounded-2xl transition-all group">
                <Phone className="h-5 w-5 text-blue-400 mb-2 group-hover:scale-110 transition-transform" />
                <h3 className="font-bold text-slate-900 text-xs mb-1">{t.call}</h3>
              </a>
              <a href={`mailto:${ADMIN_EMAIL}`} className="flex flex-col items-center justify-center p-4 bg-slate-50/40 hover:bg-purple-500/10 border border-slate-200 hover:border-purple-500/50 rounded-2xl transition-all group">
                <Mail className="h-5 w-5 text-purple-400 mb-2 group-hover:scale-110 transition-transform" />
                <h3 className="font-bold text-slate-900 text-xs mb-1">{t.email}</h3>
              </a>
            </div>
          </div>

          <div className="w-full h-px bg-slate-50 my-10 relative">
            <span className="absolute left-1/2 -translate-x-1/2 -top-3 bg-[#020617] px-4 text-xs font-semibold text-slate-500 uppercase tracking-widest">
              OR
            </span>
          </div>

          {/* Registration Form */}
          <div className="bg-white shadow-sm backdrop-blur-md border border-slate-200 rounded-3xl p-6 sm:p-10 shadow-2xl animate-fade-in-up delay-100">
            <h2 className="text-xl font-bold text-slate-900 text-center mb-8">{t.formTitle}</h2>

            {error && (
              <div className="mb-6 p-4 bg-red-950/40 border border-red-800/60 rounded-xl text-sm text-red-400 flex items-start space-x-2">
                <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div className="mb-6 p-4 bg-emerald-950/40 border border-emerald-800/60 rounded-xl text-sm text-emerald-400 flex items-start space-x-2">
                <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {otpSent ? (
                <div className="space-y-6 max-w-sm mx-auto">
                  <p className="text-sm text-slate-700 text-center">
                    {lang === 'en' ? `A 6-digit OTP was sent to ${phone}.` : `আপনার ${phone} নম্বরে ৬ ডিজিটের OTP পাঠানো হয়েছে।`}
                  </p>
                  <div>
                    <input
                      type="text"
                      maxLength={6}
                      required
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="• • • • • •"
                      className="w-full text-center tracking-[0.5em] font-mono text-2xl py-4 border border-slate-200 rounded-xl bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex justify-center py-4 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 transition-all shadow-lg shadow-blue-500/20"
                  >
                    {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : t.verifyRegBtn}
                  </button>
                  <div className="text-center">
                    <button type="button" onClick={() => setOtpSent(false)} className="text-xs text-slate-500 hover:text-slate-900">
                      ← {lang === 'en' ? 'Edit Details' : 'তথ্য পরিবর্তন করুন'}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {/* Personal Info */}
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">{t.fullName}</label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                        <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} placeholder={t.placeholderName} required className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-blue-500/50" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">{t.emailLabel}</label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                        <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder={t.placeholderEmail} className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-blue-500/50" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">{t.phoneLabel}</label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                        <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder={t.placeholderPhone} required className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-blue-500/50" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">{t.passwordLabel}</label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                        <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder={t.placeholderPassword} required minLength={6} className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-blue-500/50" />
                      </div>
                    </div>
                    
                    {/* Professional Info */}
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">{t.specialtyLabel}</label>
                      <div className="relative">
                        <Stethoscope className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                        <input type="text" value={specialty} onChange={e => setSpecialty(e.target.value)} placeholder={t.placeholderSpecialty} required className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-blue-500/50" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">{t.bmdcLabel}</label>
                      <div className="relative">
                        <ShieldCheck className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                        <input type="text" value={bmdcNumber} onChange={e => setBmdcNumber(e.target.value)} placeholder={t.placeholderBmdc} required className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-blue-500/50" />
                      </div>
                    </div>

                    {/* Chamber Info */}
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 mb-1">{t.chamberNameLabel}</label>
                      <div className="relative">
                        <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                        <input type="text" value={chamberName} onChange={e => setChamberName(e.target.value)} placeholder={t.placeholderChamberName} required className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-blue-500/50" />
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 mb-1">{t.chamberAddressLabel}</label>
                      <textarea value={chamberAddress} onChange={e => setChamberAddress(e.target.value)} placeholder={t.placeholderChamberAddress} required rows={2} className="w-full px-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-blue-500/50 resize-none" />
                    </div>

                    {/* Document Uploads */}
                    <div className="sm:col-span-2 border border-dashed border-slate-200 rounded-xl p-4 bg-white/30">
                      <label className="block text-xs font-semibold text-slate-700 mb-2 flex items-center gap-2">
                        <Upload className="h-4 w-4 text-blue-400" /> {t.nidUpload}
                      </label>
                      <input type="file" accept="image/*,.pdf" onChange={e => setNidFile(e.target.files?.[0] || null)} required className="text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-blue-500/10 file:text-blue-400 hover:file:bg-blue-500/20" />
                    </div>
                    
                    <div className="sm:col-span-2 border border-dashed border-slate-200 rounded-xl p-4 bg-white/30">
                      <label className="block text-xs font-semibold text-slate-700 mb-2 flex items-center gap-2">
                        <FileText className="h-4 w-4 text-blue-400" /> {t.bmdcUpload}
                      </label>
                      <input type="file" accept="image/*,.pdf" onChange={e => setBmdcFile(e.target.files?.[0] || null)} required className="text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-blue-500/10 file:text-blue-400 hover:file:bg-blue-500/20" />
                    </div>
                  </div>

                  <div className="flex items-start space-x-2 pt-2">
                    <input id="termsAccepted" type="checkbox" checked={termsAccepted} onChange={e => setTermsAccepted(e.target.checked)} className="mt-1 rounded border-slate-100 bg-slate-50 text-blue-600 focus:ring-blue-500/50" />
                    <label htmlFor="termsAccepted" className="text-xs text-slate-500 font-medium leading-relaxed">
                      {lang === 'en' ? (
                        <span>I confirm my details are correct and I accept the <Link href="/terms" className="text-blue-500 hover:underline">Terms</Link> and <Link href="/privacy" className="text-blue-500 hover:underline">Privacy Policy</Link>.</span>
                      ) : (
                        <span>আমি নিশ্চিত করছি যে আমার সকল তথ্য সঠিক এবং আমি সাইটের <Link href="/terms" className="text-blue-500 hover:underline">শর্তাবলী</Link> মেনে নিচ্ছি।</span>
                      )}
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={sendingOtp}
                    className="w-full flex justify-center py-4 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 transition-all shadow-lg shadow-blue-500/20"
                  >
                    {sendingOtp ? <Loader2 className="h-5 w-5 animate-spin" /> : t.sendOtpBtn}
                  </button>
                </>
              )}
            </form>

            <div className="mt-8 pt-6 border-t border-slate-200/50">
              <p className="text-xs text-slate-500 text-center">
                {t.securityNote}
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
