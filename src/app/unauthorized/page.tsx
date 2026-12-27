'use client';

import Link from 'next/link';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

export default function UnauthorizedPage() {
  return (
    <div className="min-h-screen bg-[#020617] text-slate-900 flex flex-col items-center justify-center px-4 text-center">
      <div className="p-5 bg-red-500/10 rounded-2xl mb-6 border border-red-500/20">
        <ShieldAlert className="h-12 w-12 text-red-400" />
      </div>
      <h1 className="text-4xl font-extrabold text-slate-900 mb-2">403</h1>
      <p className="text-xl font-semibold text-red-400 mb-3">Unauthorized Access</p>
      <p className="text-slate-500 text-sm max-w-sm mb-8">
        You don&apos;t have permission to view this page. Please log in with the correct account.
      </p>
      <Link
        href="/login"
        className="inline-flex items-center space-x-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold px-5 py-3 rounded-xl transition-all shadow-lg shadow-blue-500/20"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Go to Login</span>
      </Link>
    </div>
  );
}
