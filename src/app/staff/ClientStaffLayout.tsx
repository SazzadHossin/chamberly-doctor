'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { LanguageProvider } from '@/context/LanguageContext';
import { StaffSidebar } from '@/components/staff/StaffSidebar';
import { fetchAuthPayload, AuthPayload } from '@/lib/auth-client';
import { ShieldAlert, Loader2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

const ROUTE_PERMISSION_MAP: Record<string, string> = {
  '/staff/solo-doctors': 'can_manage_doctors',
  '/staff/verifications': 'can_manage_doctors',
  '/staff/subscriptions': 'can_manage_billing',
  '/staff/support': 'can_view_tickets',
  '/staff/medicines': 'can_view_medicines',
  '/staff/diagnoses': 'can_view_diagnoses',
  '/staff/investigations': 'can_view_investigations',
  '/staff/complaints': 'can_view_complaints',
  '/staff/patients': 'can_view_patients',
};

function StaffContentGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<AuthPayload | null>(null);
  const [perms, setPerms] = useState<Record<string, boolean> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      fetchAuthPayload(),
      fetch('/api/staff/me').then(r => r.ok ? r.json() : { permissions: null }).catch(() => ({ permissions: null }))
    ]).then(([auth, staffData]) => {
      if (!mounted) return;
      setUser(auth);
      setPerms(staffData?.permissions || null);
      setLoading(false);
    });
    return () => { mounted = false; };
  }, []);

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[60vh] gap-3 text-slate-500">
        <Loader2 className="h-6 w-6 animate-spin text-purple-600" />
        <span className="text-sm font-medium">Loading permissions...</span>
      </div>
    );
  }

  // Admins have full access
  if (user?.role === 'admin') {
    return <>{children}</>;
  }

  // For support staff, check path permission
  const requiredPerm = Object.entries(ROUTE_PERMISSION_MAP).find(([prefix]) =>
    pathname === prefix || pathname.startsWith(prefix + '/')
  )?.[1];

  if (requiredPerm && perms && !perms[requiredPerm]) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[65vh] p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-8 shadow-xl text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto text-amber-500">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            You do not have permission to access this module. Please contact your system administrator to update your staff permissions.
          </p>
          <div className="pt-2">
            <Link
              href="/staff"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded-xl shadow-md transition-all"
            >
              <ArrowLeft className="h-4 w-4" /> Return to Overview
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export default function ClientStaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <StaffSidebar />

        <main className="lg:ml-64 min-h-screen flex flex-col pt-14 lg:pt-0 bg-slate-50">
          <div className="relative z-10 flex-1 px-4 sm:px-6 py-5 sm:py-6">
            <StaffContentGuard>{children}</StaffContentGuard>
          </div>
        </main>
      </div>
    </LanguageProvider>
  );
}
