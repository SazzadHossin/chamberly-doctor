'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Stethoscope,
  User,
  Mail,
  Phone,
  Lock,
  Building2,
  FileText,
  Upload,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Loader2,
  ArrowLeft
} from 'lucide-react';
import Link from 'next/link';

export default function AddDoctorPage() {
  const router = useRouter();

  // Form states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState(''); // default empty so placeholder shows
  const [specialty, setSpecialty] = useState('');
  const [bmdcNumber, setBmdcNumber] = useState('');
  const [chamberName, setChamberName] = useState('');
  const [chamberAddress, setChamberAddress] = useState('');

  // Removed File states as they are not needed for manual admin onboarding

  // Submission states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // File upload logic removed

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!fullName.trim() || !phone.trim() || !password.trim() || !specialty.trim() || !bmdcNumber.trim() || !chamberName.trim() || !chamberAddress.trim()) {
      setError('Please fill in all required fields.');
      return;
    }



    setLoading(true);
    try {


      // Submit form
      const res = await fetch('/api/admin/add-doctor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          specialty: specialty.trim(),
          bmdcNumber: bmdcNumber.trim(),
          chamberName: chamberName.trim(),
          chamberAddress: chamberAddress.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add doctor');
      
      setSuccessMsg('Doctor added successfully!');
      setTimeout(() => router.push('/admin'), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add doctor');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link
          href="/admin"
          className="p-2 bg-white border border-slate-200 rounded-xl text-slate-700 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Stethoscope className="h-6 w-6 text-purple-500" />
            Add New Doctor
          </h1>
          <p className="text-sm text-slate-700 mt-1">
            Manually onboard a doctor. This bypasses OTP verification and automatically activates the account.
          </p>
        </div>
      </div>

      <div className="glass-card rounded-3xl p-6 sm:p-8">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-start space-x-2">
            <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-600 flex items-start space-x-2">
            <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Personal Info */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name (English)</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="e.g. Dr. Abdur Rahim" required className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-purple-500/50" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email Address (Optional)</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="doctor@example.com" className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-purple-500/50" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="e.g. 01712345678" required className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-purple-500/50" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Initial Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                <input type="text" value={password} onChange={e => setPassword(e.target.value)} placeholder="123456" required minLength={6} className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-purple-500/50" />
              </div>
            </div>
            
            {/* Professional Info */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Specialty</label>
              <div className="relative">
                <Stethoscope className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                <input type="text" value={specialty} onChange={e => setSpecialty(e.target.value)} placeholder="e.g. Medicine" required className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-purple-500/50" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">BMDC Registration Number</label>
              <div className="relative">
                <ShieldCheck className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                <input type="text" value={bmdcNumber} onChange={e => setBmdcNumber(e.target.value)} placeholder="e.g. A-12345" required className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-purple-500/50" />
              </div>
            </div>

            {/* Chamber Info */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Main Chamber Name</label>
              <div className="relative">
                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                <input type="text" value={chamberName} onChange={e => setChamberName(e.target.value)} placeholder="e.g. Labaid Dhanmondi" required className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-purple-500/50" />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Chamber Address</label>
              <textarea value={chamberAddress} onChange={e => setChamberAddress(e.target.value)} placeholder="e.g. House 1, Road 2, Dhanmondi" required rows={2} className="w-full px-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-900 text-sm focus:ring-2 focus:ring-purple-500/50 resize-none" />
            </div>

          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex justify-center py-3.5 rounded-xl text-sm font-bold text-white bg-purple-600 hover:bg-purple-500 disabled:opacity-50 transition-all shadow-lg shadow-purple-500/20"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Create Doctor Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
