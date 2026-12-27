'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ShieldCheck,
  CreditCard,
  LogOut,
  Globe,
  LayoutDashboard,
  LifeBuoy,
  Rocket,
  Menu,
  X,
  MessageSquare,
  Pill,
  TestTube,
  Activity,
  ClipboardList,
  ShieldAlert,
  KeyRound,
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { useLang } from '@/context/LanguageContext';
import { useState, useEffect } from 'react';
import { getAuthPayload, AuthPayload } from '@/lib/auth-client';

const navTranslations = {
  en: {
    overview: 'Overview',
    profile: 'Profile & Security',
    soloDoctors: 'Doctors',
    verifications: 'Doctor Verifications',
    subscriptions: 'Subscriptions',
    support: 'Support Tickets',
    smsGateway: 'SMS Gateway',
    smsQuota: 'SMS Quotas',
    medicines: 'Medicines',
    diagnoses: 'Diagnoses',
    investigations: 'Investigations',
    complaints: 'Complaints',
    auditLogs: 'Audit Logs',
    logout: 'Logout',
    admin: 'Admin',
    supportStaff: 'Support Staff',
    patients: 'Patients',
    menu: 'Menu',
  },
  bn: {
    overview: 'ওভারভিউ',
    profile: 'প্রোফাইল ও নিরাপত্তা',
    soloDoctors: 'ডাক্তারগণ',
    verifications: 'ডাক্তার যাচাই',
    subscriptions: 'সাবস্ক্রিপশন',
    support: 'সাপোর্ট টিকিট',
    smsGateway: 'SMS গেটওয়ে',
    smsQuota: 'SMS কোটা',
    medicines: 'ওষুধ',
    diagnoses: 'রোগ',
    investigations: 'টেস্ট',
    complaints: 'উপসর্গ',
    auditLogs: 'অডিট লগস',
    logout: 'লগআউট',
    admin: 'অ্যাডমিন',
    supportStaff: 'সাপোর্ট স্টাফ',
    patients: 'পেশেন্ট তালিকা',
    menu: 'মেনু',
  },
};

const navItems = [
  { labelKey: 'overview' as const, href: '/admin', icon: LayoutDashboard },
  { labelKey: 'profile' as const, href: '/admin/profile', icon: KeyRound },
  { labelKey: 'soloDoctors' as const, href: '/admin/solo-doctors', icon: Globe },
  { labelKey: 'verifications' as const, href: '/admin/verifications', icon: ShieldCheck },
  { labelKey: 'medicines' as const, href: '/admin/medicines', icon: Pill },
  { labelKey: 'diagnoses' as const, href: '/admin/diagnoses', icon: Activity },
  { labelKey: 'investigations' as const, href: '/admin/investigations', icon: TestTube },
  { labelKey: 'complaints' as const, href: '/admin/complaints', icon: ClipboardList },
  { labelKey: 'subscriptions' as const, href: '/admin/subscriptions', icon: CreditCard },
  { labelKey: 'support' as const, href: '/admin/support', icon: LifeBuoy },
  { labelKey: 'smsGateway' as const, href: '/admin/sms-gateway', icon: MessageSquare },
  { labelKey: 'smsQuota' as const, href: '/admin/sms-quota', icon: CreditCard },
  { labelKey: 'supportStaff' as const, href: '/admin/staff', icon: ShieldCheck },
  { labelKey: 'patients' as const, href: '/admin/patients', icon: Activity },
  { labelKey: 'auditLogs' as const, href: '/admin/audit-logs', icon: ShieldAlert },
];

interface NavLinksProps {
  pathname: string;
  t: typeof navTranslations['en'] | typeof navTranslations['bn'];
  onNavigate?: () => void;
}

function NavLinks({ pathname, t, onNavigate, user }: NavLinksProps & { user: AuthPayload | null }) {
  return (
    <>
      {navItems.map(({ labelKey, href, icon: Icon }) => {
        const isActive =
          href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
              isActive
                ? 'bg-purple-600 text-white shadow-md shadow-purple-500/20'
                : 'text-slate-700 hover:text-slate-900 hover:bg-slate-50 hover:translate-x-1'
            }`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 ${
                isActive ? 'text-white' : 'text-slate-600 group-hover:text-slate-700'
              }`}
            />
            <span>{t[labelKey]}</span>
          </Link>
        );
      })}
    </>
  );
}

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, toggleLang } = useLang();
  const t = navTranslations[lang];
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [user, setUser] = useState<AuthPayload | null>(null);

  useEffect(() => {
    const payload = getAuthPayload();
    setUser(payload);
  }, []);

  const roleLabel = t.admin;

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  return (
    <>
      {/* ── Mobile Top Bar ───────────────────────────────────────────────── */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 py-3 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <Logo size="sm" />
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-500/15 text-purple-400 border border-purple-500/20">
            {roleLabel}
          </span>
          <button
            id="admin-mobile-menu-btn"
            onClick={() => setDrawerOpen(true)}
            aria-label={t.menu}
            className="p-2 rounded-xl text-slate-700 hover:text-slate-900 hover:bg-slate-100/60 transition-colors"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* ── Drawer Backdrop ───────────────────────────────────────────────── */}
      {drawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-white/60 backdrop-blur-sm"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* ── Mobile Slide-out Drawer ───────────────────────────────────────── */}
      <div
        className={`lg:hidden fixed top-0 right-0 bottom-0 z-[60] w-72 bg-white border-l border-slate-200 flex flex-col transition-transform duration-300 ease-in-out ${
          drawerOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Drawer header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <Logo size="sm" />
          <button
            id="admin-mobile-close-btn"
            onClick={() => setDrawerOpen(false)}
            className="p-1.5 rounded-lg text-slate-700 hover:text-slate-900 hover:bg-slate-100/60 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Role badge */}
        <div className="px-5 py-3 border-b border-slate-200">
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-500/15 text-purple-400 border border-purple-500/20">
            {roleLabel}
          </span>
        </div>

        {/* Nav items */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          <NavLinks pathname={pathname} t={t} onNavigate={() => setDrawerOpen(false)} user={user} />
        </nav>

        {/* Bottom actions */}
        <div className="px-3 pb-6 pt-3 border-t border-slate-200 space-y-1">
          <button
            onClick={() => { toggleLang(); setDrawerOpen(false); }}
            className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-50 hover:translate-x-1 transition-all"
          >
            <Globe className="h-4 w-4 shrink-0 text-slate-600" />
            <span>{lang === 'en' ? 'বাংলায় দেখুন' : 'View in English'}</span>
          </button>
          <button
            onClick={handleLogout}
            className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:text-red-600 hover:bg-red-50 hover:translate-x-1 transition-all"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>{t.logout}</span>
          </button>
        </div>
      </div>

      {/* ── Desktop Sidebar (unchanged) ───────────────────────────────────── */}
      <aside className="hidden lg:flex flex-col w-64 h-screen bg-white border-r border-slate-200 fixed left-0 top-0 z-40">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-slate-200 flex flex-col items-start gap-2 shrink-0">
          <Logo size="md" />
          <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-bold bg-purple-500/15 text-purple-400 border border-purple-500/20 uppercase tracking-wider">
            {roleLabel}
          </span>
        </div>

        <nav className="flex-1 min-h-0 px-3 py-4 space-y-0.5 overflow-y-auto">
          <NavLinks pathname={pathname} t={t} user={user} />
        </nav>

        <div className="px-3 pb-5 pt-3 border-t border-slate-200 space-y-1 shrink-0">
          <button
            onClick={toggleLang}
            className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-50 hover:translate-x-1 transition-all"
          >
            <Globe className="h-4 w-4 shrink-0 text-slate-600" />
            <span>{lang === 'en' ? 'বাংলায় দেখুন' : 'View in English'}</span>
          </button>
          <button
            onClick={handleLogout}
            className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:text-red-600 hover:bg-red-50 hover:translate-x-1 transition-all"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>{t.logout}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
