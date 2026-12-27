'use client';

import { useEffect, useState, useCallback } from 'react';
import { LanguageProvider } from '@/context/LanguageContext';
import { AssistantDoctorProvider } from '@/context/AssistantDoctorContext';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { BottomNav } from '@/components/dashboard/BottomNav';
import { AuthPayload, fetchAuthPayload } from '@/lib/auth-client';
import { initFetchInterceptor } from '@/lib/fetch-interceptor';
import { Loader2, AlertCircle, LogOut, Clock, Ban, ShieldAlert, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';

// Initialize fetch interceptor globally on the client side
initFetchInterceptor();

const ASSISTANT_FORBIDDEN_ROUTES = [
  '/dashboard/assistants',
  '/dashboard/settings',
  '/dashboard/prescriptions/new',
];

const ASSISTANT_ROUTE_PERMISSION_MAP: Record<string, string> = {
  '/dashboard/queue': 'can_manage_queue',
  '/dashboard/appointments': 'can_manage_appointments',
  '/dashboard/patients': 'can_manage_appointments',
  '/dashboard/prescriptions': 'can_manage_appointments',
  '/dashboard/billing': 'can_collect_billing',
  '/dashboard/chambers': 'can_edit_chamber',
  '/dashboard/reports': 'can_view_reports',
  '/dashboard/analytics': 'can_view_reports',
  '/dashboard/support': 'can_manage_support',
};

export default function ClientDashboardLayout({ children, initialLang }: { children: React.ReactNode, initialLang?: 'en' | 'bn' }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AuthPayload | null>(null);
  const [assistantPerms, setAssistantPerms] = useState<Record<string, boolean> | null>(null);
  const [checkingAssistantPerms, setCheckingAssistantPerms] = useState(false);
  
  // Subscription blocking states
  const [subStatus, setSubStatus] = useState<string>('trial');
  const [checkingSub, setCheckingSub] = useState(true);
  const [isGracePeriod, setIsGracePeriod] = useState<boolean>(false);
  const [graceDaysLeft, setGraceDaysLeft] = useState<number>(0);
  
  // Quick payment proof form
  const [txId, setTxId] = useState('');
  const [method, setMethod] = useState<'bkash' | 'nagad'>('bkash');
  const [amount, setAmount] = useState('1000');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isDoctor = user?.role === 'doctor';
  const isAssistant = user?.role === 'assistant';

  const isForbiddenForAssistant = Boolean(
    isAssistant &&
    ASSISTANT_FORBIDDEN_ROUTES.some((r) => pathname === r || pathname.startsWith(r + '/'))
  );

  const requiredAssistantPerm = isAssistant
    ? Object.entries(ASSISTANT_ROUTE_PERMISSION_MAP).find(([prefix]) =>
        pathname === prefix || pathname.startsWith(prefix + '/')
      )?.[1]
    : null;

  const isPermissionDeniedForAssistant = Boolean(
    isAssistant &&
    requiredAssistantPerm &&
    assistantPerms &&
    !assistantPerms[requiredAssistantPerm]
  );

  const checkSubscription = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard/subscription');
      if (!res.ok) return;
      const data = await res.json();
      if (data.subscription) {
        setSubStatus(data.subscription.status);
        setIsGracePeriod(data.subscription.isGracePeriod || false);
        setGraceDaysLeft(data.subscription.graceDaysLeft || 0);
      } else if (data.status === 'no_subscription') {
        setSubStatus('pending_verification');
      }
    } catch {
      // silent fail
    } finally {
      setCheckingSub(false);
    }
  }, []);

  useEffect(() => {
    fetchAuthPayload().then((auth) => {
      setUser(auth);
    });
  }, []);

  useEffect(() => {
    if (user && isDoctor) {
      checkSubscription();
    } else {
      setCheckingSub(false);
    }

    if (user && user.role === 'assistant') {
      setCheckingAssistantPerms(true);
      fetch('/api/dashboard/assistants/me/permissions')
        .then(res => res.ok ? res.json() : { permissions: null })
        .then(data => {
          setAssistantPerms(data.permissions || null);
        })
        .catch(() => {})
        .finally(() => setCheckingAssistantPerms(false));
    }
  }, [user, isDoctor, checkSubscription]);

  async function handleQuickPaySubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!txId.trim()) {
      setError('Transaction ID is required.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/dashboard/subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactionId: txId.trim(),
          paymentMethod: method,
          amount: Number(amount),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit payment proof');
      setSuccess('Payment details submitted successfully! Admin will verify shortly.');
      setTxId('');
      checkSubscription();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const isBlocked = isDoctor && subStatus === 'expired';
  const isPending = isDoctor && subStatus === 'pending_verification';
  const isSuspended = isDoctor && (user as any).verificationStatus === 'rejected';

  return (
    <LanguageProvider initialLang={initialLang}>
      <AssistantDoctorProvider>
        <div className="min-h-screen bg-slate-50 text-slate-900">
          {/* Desktop sidebar */}
          <div className="print:hidden">
            <Sidebar user={user} />
          </div>

        {/* Main content area */}
        <main className="lg:ml-64 xl:ml-72 print:!ml-0 min-h-screen flex flex-col print:bg-white bg-slate-50">
          {/* Ambient glow blobs - removed or adjusted for light theme */}
          <div className="fixed top-0 left-0 w-full h-full pointer-events-none overflow-hidden z-0">
            <div className="absolute top-[-15%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-blue-500/5 blur-[120px]" />
          </div>

          {/* Account Suspended Overlay */}
          {isSuspended ? (
            <div className="relative z-[300] flex-1 flex items-center justify-center p-4 sm:p-6 bg-white min-h-screen">
              <div className="w-full max-w-md bg-white border border-red-200 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-red-100/50 space-y-6 text-center">
                <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto text-red-500">
                  <Ban className="h-7 w-7" />
                </div>
                <div className="space-y-2">
                  <h1 className="text-xl font-extrabold text-slate-900">Account Suspended</h1>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Your Chamberly Doctor account has been suspended by the Admin. You cannot access your dashboard at this time.
                  </p>
                  <p className="text-xs text-slate-500">
                    Please contact the platform admin to resolve this issue.
                  </p>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition-all"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </div>
            </div>
          ) : isBlocked ? (
            <div className="relative z-[300] flex-1 flex items-center justify-center p-4 sm:p-6 bg-white shadow-sm backdrop-blur-md min-h-screen">
              <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-slate-200/50 space-y-6">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto text-red-500">
                    <AlertCircle className="h-6 w-6" />
                  </div>
                  <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">Subscription Expired</h1>
                  <p className="text-xs text-slate-700">
                    Your Chamberly Doctor workspace subscription has expired. Submit a renewal payment reference to reactivate.
                  </p>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-1.5">
                  <p className="font-semibold text-slate-700">Payment Steps:</p>
                  <p className="text-slate-700 leading-relaxed">
                    Send <strong>৳{process.env.NEXT_PUBLIC_SUBSCRIPTION_PRICE || '1,000'}</strong> to Merchant Wallet: <span className="text-blue-600 font-bold">{process.env.NEXT_PUBLIC_PAYMENT_NUMBER || '+8801711000000'}</span> (bKash/Nagad) and submit your transaction ID below.
                  </p>
                </div>

                {error && (
                  <div className="p-3 bg-red-950/40 border border-red-800/60 rounded-xl text-[11px] text-red-400">
                    {error}
                  </div>
                )}
                {success && (
                  <div className="p-3 bg-emerald-950/40 border border-emerald-800/60 rounded-xl text-[11px] text-emerald-400">
                    {success}
                  </div>
                )}

                <form onSubmit={handleQuickPaySubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Method</label>
                      <select
                        value={method}
                        onChange={(e) => setMethod(e.target.value as 'bkash' | 'nagad')}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                      >
                        <option value="bkash">bKash</option>
                        <option value="nagad">Nagad</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Amount (BDT)</label>
                      <input
                        type="number"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Transaction ID (TrxID)</label>
                    <input
                      type="text"
                      value={txId}
                      onChange={(e) => setTxId(e.target.value)}
                      placeholder="e.g. 9J28DA8392"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5"
                  >
                    {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Activate Workspace
                  </button>
                </form>

                <div className="flex gap-2 pt-2 border-t border-slate-200">
                  <button
                    onClick={checkSubscription}
                    className="flex-1 py-2.5 bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold rounded-xl transition-all"
                  >
                    Check Status
                  </button>
                  <button
                    onClick={handleLogout}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 text-xs font-bold rounded-xl transition-all"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Log Out
                  </button>
                </div>
              </div>
            </div>
          ) : isPending ? (
            <div className="relative z-[300] flex-1 flex items-center justify-center p-4 sm:p-6 bg-white shadow-sm backdrop-blur-md min-h-screen">
              <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-slate-200/50 space-y-6">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto text-amber-500">
                    <Clock className="h-6 w-6 animate-pulse" />
                  </div>
                  <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">Account Verification Pending</h1>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Your BMDC certificate, NID document, and chamber profile have been submitted. An admin is currently verifying your details to activate your portal.
                  </p>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-2">
                  <p className="font-bold text-slate-700 uppercase tracking-widest text-[10px]">Contact Admin for Activation:</p>
                  <p className="text-slate-700">
                    Phone: <strong className="text-slate-900">{process.env.NEXT_PUBLIC_ADMIN_PHONE || '01725388973'}</strong>
                  </p>
                  <p className="text-slate-700">
                    Email: <strong className="text-slate-900">{process.env.NEXT_PUBLIC_ADMIN_EMAIL || 'sazzadsojib007@gmail.com'}</strong>
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  <a
                    href={`tel:${process.env.NEXT_PUBLIC_ADMIN_PHONE || '01725388973'}`}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-blue-500/20 text-center"
                  >
                    Call Admin
                  </a>
                  <a
                    href={`https://wa.me/88${process.env.NEXT_PUBLIC_ADMIN_PHONE || '01725388973'}?text=Hello%2C%20I%20have%20submitted%20my%20Chamberly%20Doctor%20setup%20details.%20Please%20verify%20my%20account.`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/20 text-center"
                  >
                    WhatsApp Admin
                  </a>
                  <a
                    href={`mailto:${process.env.NEXT_PUBLIC_ADMIN_EMAIL || 'sazzadsojib007@gmail.com'}`}
                    className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold rounded-xl transition-all border border-slate-200 flex items-center justify-center gap-1.5 text-center"
                  >
                    Email Admin
                  </a>
                </div>

                <div className="flex gap-2 pt-2 border-t border-slate-200">
                  <button
                    onClick={checkSubscription}
                    className="flex-1 py-2.5 bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold rounded-xl transition-all"
                  >
                    Check Status
                  </button>
                  <button
                    onClick={handleLogout}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 text-xs font-bold rounded-xl transition-all"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Log Out
                  </button>
                </div>
              </div>
            </div>
          ) : checkingSub ? (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center gap-2 py-20 text-slate-700 text-xs font-semibold">
              <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
              Loading your workspace...
            </div>
          ) : (
            /* Scrollable content */
            <div className="relative z-10 flex-1 px-4 sm:px-6 py-5 sm:py-6 pb-24 lg:pb-6 print:p-0">
              {isGracePeriod && (
                <div className="bg-amber-950/40 border border-amber-500/50 rounded-2xl p-4 flex items-start gap-3 shadow-lg mb-6 print:hidden">
                  <div className="text-amber-500 mt-0.5">
                    <AlertCircle className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-amber-500 font-bold text-sm">Subscription Past Due</h3>
                    <p className="text-amber-200/80 text-xs mt-1 leading-relaxed">
                      Your subscription has expired. You are currently in a grace period to avoid service interruption. 
                      Please renew your subscription within <strong className="text-amber-400">{graceDaysLeft} {graceDaysLeft === 1 ? 'day' : 'days'}</strong> to keep accepting patient bookings.
                    </p>
                  </div>
                </div>
              )}
              {isForbiddenForAssistant || isPermissionDeniedForAssistant ? (
                <div className="flex-1 flex items-center justify-center min-h-[60vh] p-4">
                  <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-8 shadow-xl text-center space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto text-amber-500">
                      <ShieldAlert className="h-7 w-7" />
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {isForbiddenForAssistant 
                        ? "This module is strictly restricted to verified doctors. Assistants cannot access administrative settings or prescription authoring."
                        : "You do not have permission to access this module. Please contact your doctor to configure your chamber permissions."}
                    </p>
                    <div className="pt-2">
                      <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-md transition-all"
                      >
                        <ArrowLeft className="h-4 w-4" /> Return to Dashboard
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                children
              )}
            </div>
          )}
        </main>

        {/* Mobile bottom nav */}
        <div className="print:hidden">
          <BottomNav user={user} />
        </div>
        </div>
      </AssistantDoctorProvider>
    </LanguageProvider>
  );
}
