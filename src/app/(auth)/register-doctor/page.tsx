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
  Stethoscope,
  Award,
  FileCheck,
  Upload,
  FileText,
  IdCard,
} from 'lucide-react';

export default function DoctorRegisterPage() {
  const router = useRouter();
  const [lang, setLang] = useState<'en' | 'bn'>('en');

  const [fullName, setFullName] = useState('');
  const [bmdcRegNumber, setBmdcRegNumber] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [degrees, setDegrees] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Document Upload States
  const [bmdcCertFile, setBmdcCertFile] = useState<File | null>(null);
  const [nidDocFile, setNidDocFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const toggleLanguage = () => {
    setLang((prev) => (prev === 'en' ? 'bn' : 'en'));
  };

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (file: File | null) => void
  ) => {
    if (e.target.files && e.target.files[0]) {
      setter(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!bmdcCertFile) {
      setError(
        lang === 'en'
          ? 'Please upload your BMDC Certificate for Admin Verification.'
          : 'এডমিন ভেরিফিকেশনের জন্য অনুগ্রহ করে আপনার বিএমডিসি সনদ আপলোড করুন।'
      );
      setLoading(false);
      return;
    }

    if (!nidDocFile) {
      setError(
        lang === 'en'
          ? 'Please upload your NID / National ID Document.'
          : 'অনুগ্রহ করে আপনার এনআইডি (NID) বা জাতীয় পরিচয়পত্রের ছবি আপলোড করুন।'
      );
      setLoading(false);
      return;
    }

    try {
      // Convert files to Base64 for submission
      const bmdcBase64 = await fileToBase64(bmdcCertFile);
      const nidBase64 = await fileToBase64(nidDocFile);

      const res = await fetch('/api/auth/register-doctor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          bmdcRegNumber,
          specialty,
          degrees,
          phone,
          email: email || null,
          password,
          bmdcCertificate: {
            name: bmdcCertFile.name,
            data: bmdcBase64,
          },
          nidDocument: {
            name: nidDocFile.name,
            data: nidBase64,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Doctor registration failed');
      }

      setSuccess(true);
      setTimeout(() => {
        router.push('/login');
      }, 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans relative">
      {/* Top Header Controls */}
      <div className="absolute top-5 left-5 z-50">
        <Link
          href="/"
          className="flex items-center space-x-1.5 text-xs font-bold bg-white text-slate-700 hover:text-blue-600 px-3.5 py-2.5 rounded-xl border border-slate-200 shadow-sm transition-all"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>{lang === 'en' ? 'Back to Home' : 'হোম পেজে ফিরুন'}</span>
        </Link>
      </div>

      <div className="absolute top-5 right-5 z-50">
        <button
          onClick={toggleLanguage}
          className="flex items-center space-x-1 text-xs font-bold bg-white text-slate-700 px-3.5 py-2.5 rounded-xl border border-slate-200 shadow-sm hover:bg-slate-50 transition-all"
        >
          <Globe className="h-3.5 w-3.5 text-blue-600" />
          <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
        </button>
      </div>

      {/* Main Container */}
      <div className="sm:mx-auto sm:w-full sm:max-w-xl">
        <div className="flex justify-center items-center space-x-2.5">
          <div className="p-2.5 bg-blue-600 rounded-xl shadow-md shadow-blue-500/20">
            <Activity className="h-5 w-5 text-white" />
          </div>
          <span className="text-2xl font-black tracking-tight text-slate-900">
            Chamberly<span className="text-blue-600">Doctor</span>
          </span>
        </div>

        <h2 className="mt-4 text-center text-2xl sm:text-3xl font-extrabold text-slate-900">
          {lang === 'en' ? 'Doctor Verification Registration' : 'ডাক্তার ভেরিফিকেশন ও রেজিস্ট্রেশন'}
        </h2>
        <p className="mt-1.5 text-center text-xs text-slate-500 max-w-md mx-auto">
          {lang === 'en'
            ? 'Submit your BMDC certificate and NID document for Admin verification. Activation required for full access.'
            : 'এডমিন ভেরিফিকেশনের জন্য আপনার বিএমডিসি সনদ এবং এনআইডি কার্ড জমা দিন।'}
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-xl">
        <div className="bg-white py-8 px-6 sm:px-10 shadow-xl rounded-3xl border border-slate-200">
          {error && (
            <div className="mb-5 p-4 bg-red-50 border border-red-200 rounded-2xl text-xs font-semibold text-red-700 flex items-center space-x-2.5">
              <ShieldAlert className="h-5 w-5 text-red-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-5 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs font-semibold text-emerald-800 space-y-1.5">
              <div className="flex items-center space-x-2 font-bold text-sm">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                <span>
                  {lang === 'en'
                    ? 'Registration & Documents Submitted Successfully!'
                    : 'রেজিস্ট্রেশন ও ডকুমেন্টস সফলভাবে জমা হয়েছে!'}
                </span>
              </div>
              <p className="text-xs text-emerald-700 leading-relaxed">
                {lang === 'en'
                  ? 'Your BMDC Certificate and NID are pending Super Admin approval. You will be notified once activated.'
                  : 'আপনার বিএমডিসি সনদ ও এনআইডি এডমিন পর্যালোচনায় রয়েছে। একাউন্ট সক্রিয় হলে সাথে সাথেই নোটিফিকেশন পাবেন।'}
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'en' ? 'Full Name (with Title)' : 'পূর্ণ নাম (ডিগ্রীসহ)'}
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={lang === 'en' ? 'e.g. Dr. Md. Rakan-Uz-Zaman' : 'যেমন: ডাঃ মোঃ রাকান-উজ্জামান'}
                    className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'en' ? 'BMDC Registration Number' : 'বিএমডিসি রেজিস্ট্রেশন নম্বর'}
                </label>
                <div className="relative">
                  <FileCheck className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={bmdcRegNumber}
                    onChange={(e) => setBmdcRegNumber(e.target.value)}
                    placeholder="e.g. A-43521"
                    className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white transition-all"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'en' ? 'Specialty' : 'বিশেষজ্ঞতা'}
                </label>
                <div className="relative">
                  <Stethoscope className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder={lang === 'en' ? 'Neurologist & Medicine Specialist' : 'নিউরোলজি ও মেডিসিন বিশেষজ্ঞ'}
                    className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'en' ? 'Degrees & Qualifications' : 'ডিগ্রী ও যোগ্যতা'}
                </label>
                <div className="relative">
                  <Award className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={degrees}
                    onChange={(e) => setDegrees(e.target.value)}
                    placeholder="MBBS (DMC), FCPS, MD (Neurology)"
                    className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white transition-all"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'en' ? 'Mobile Number (Primary)' : 'মোবাইল নম্বর'}
                </label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+8801712345678"
                    className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'en' ? 'Email Address' : 'ইমেল ঠিকানা'}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="doctor@gmail.com"
                    className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Document Upload Section */}
            <div className="pt-2 pb-1 border-t border-slate-100">
              <div className="text-xs font-extrabold text-slate-900 mb-3 flex items-center space-x-1.5">
                <FileText className="h-4 w-4 text-blue-600" />
                <span>
                  {lang === 'en'
                    ? 'Verification Documents (Required)'
                    : 'যাচাইকরণ ডকুমেন্টস (আবশ্যক)'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* BMDC Certificate Upload */}
                <div className="border border-dashed border-blue-200 bg-blue-50/50 rounded-2xl p-4 text-center hover:border-blue-400 transition-all">
                  <Upload className="h-6 w-6 text-blue-600 mx-auto mb-1.5" />
                  <div className="text-xs font-bold text-slate-800">
                    {lang === 'en' ? 'BMDC Certificate' : 'বিএমডিসি সনদ'}
                  </div>
                  <div className="text-[10px] text-slate-500 mb-2">PDF / PNG / JPG (Max 5MB)</div>

                  <input
                    type="file"
                    id="bmdc-file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => handleFileChange(e, setBmdcCertFile)}
                  />
                  <label
                    htmlFor="bmdc-file"
                    className="cursor-pointer inline-flex items-center space-x-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all"
                  >
                    <span>{bmdcCertFile ? 'Change File' : 'Upload File'}</span>
                  </label>

                  {bmdcCertFile && (
                    <div className="mt-2 text-[11px] font-semibold text-emerald-700 truncate">
                      ✓ {bmdcCertFile.name}
                    </div>
                  )}
                </div>

                {/* NID Document Upload */}
                <div className="border border-dashed border-indigo-200 bg-indigo-50/50 rounded-2xl p-4 text-center hover:border-indigo-400 transition-all">
                  <IdCard className="h-6 w-6 text-indigo-600 mx-auto mb-1.5" />
                  <div className="text-xs font-bold text-slate-800">
                    {lang === 'en' ? 'NID / National ID' : 'জাতীয় পরিচয়পত্র (NID)'}
                  </div>
                  <div className="text-[10px] text-slate-500 mb-2">PDF / PNG / JPG (Max 5MB)</div>

                  <input
                    type="file"
                    id="nid-file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => handleFileChange(e, setNidDocFile)}
                  />
                  <label
                    htmlFor="nid-file"
                    className="cursor-pointer inline-flex items-center space-x-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all"
                  >
                    <span>{nidDocFile ? 'Change File' : 'Upload File'}</span>
                  </label>

                  {nidDocFile && (
                    <div className="mt-2 text-[11px] font-semibold text-emerald-700 truncate">
                      ✓ {nidDocFile.name}
                    </div>
                  )}
                </div>
              </div>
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
              className="w-full flex justify-center py-4 px-4 border border-transparent rounded-xl shadow-lg text-sm font-extrabold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none transition-all disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <span>{lang === 'en' ? 'Submit Registration & Documents' : 'রেজিস্ট্রেশন ও ডকুমেন্টস জমা দিন'}</span>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
            {lang === 'en' ? 'Already registered?' : 'ইতিমধ্যে নিবন্ধিত?'}{' '}
            <Link href="/login" className="font-bold text-blue-600 hover:underline ml-1">
              {lang === 'en' ? 'Sign In' : 'লগইন করুন'}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
