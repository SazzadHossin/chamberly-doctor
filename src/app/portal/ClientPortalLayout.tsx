'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LanguageProvider, useLang } from '@/context/LanguageContext';
import { PortalNav } from '@/components/portal/PortalNav';
import { fetchAuthPayload, AuthPayload } from '@/lib/auth-client';
import { Search, Calendar, Activity, FileText, UserCircle, Menu, X } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';

const translations = {
  en: {
    search: 'Find Doctors',
    appointments: 'My Appointments',
    liveQueue: 'Live Queue',
    records: 'Medical Records',
    profile: 'My Profile',
  },
  bn: {
    search: 'ডাক্তার খুঁজুন',
    appointments: 'আমার অ্যাপয়েন্টমেন্ট',
    liveQueue: 'লাইভ সিরিয়াল',
    records: 'মেডিকেল রেকর্ড',
    profile: 'আমার প্রোফাইল',
  }
};

function SidebarContent({ lang, pathname, closeMobile, user }: { lang: 'en' | 'bn', pathname: string, closeMobile?: () => void, user: AuthPayload | null }) {
  const t = translations[lang];
  
  const navItems = [
    { name: t.search, href: '/portal', icon: Search },
    { name: t.appointments, href: '/portal/appointments', icon: Calendar },
    { name: t.liveQueue, href: '/portal/live', icon: Activity },
    { name: t.records, href: '/portal/records', icon: FileText },
    { name: t.profile, href: '/portal/profile', icon: UserCircle },
  ];

  const displayName = user?.name ? user.name : (user?.email ?? user?.phone ?? '—');
  const roleLabel = 'Patient';

  return (
    <div className="flex flex-col py-0 w-64 h-full border-r border-slate-200 bg-white/95 backdrop-blur-md">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-slate-200 shrink-0">
        <Link href="/portal" onClick={closeMobile} className="inline-block">
          <Logo size="md" />
        </Link>
      </div>

      {/* User info */}
      {user && (
        <div className="px-4 py-4 border-b border-slate-200 shrink-0 mb-2">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-sm font-bold shrink-0">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{displayName}</p>
              <p className="text-[11px] text-[#2563EB] font-medium">{roleLabel}</p>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2 px-3 flex-1 overflow-y-auto">
      {navItems.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
        const isHome = item.href === '/portal';
        const isReallyActive = isHome ? pathname === '/portal' : isActive;
        
        const Icon = item.icon;
        
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={closeMobile}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
              isReallyActive 
                ? 'bg-[#2563EB] text-white shadow-md shadow-blue-900/20' 
                : 'text-slate-700 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span className="font-semibold text-sm">{item.name}</span>
          </Link>
        );
      })}
      </div>
    </div>
  );
}

function PortalLayoutInner({ children, user }: { children: React.ReactNode, user: AuthPayload | null }) {
  const { lang } = useLang();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 bg-grid-pattern relative">
      {/* Ambient glows */}
      <div className="fixed top-0 left-0 w-full h-full pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[60vw] h-[60vw] rounded-full bg-blue-500/6 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50vw] h-[50vw] rounded-full bg-indigo-500/6 blur-[100px]" />
      </div>

      {/* Desktop Sidebar */}
      <div className="hidden md:block relative z-20 sticky top-0 h-screen">
        <SidebarContent lang={lang} pathname={pathname} user={user} />
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="absolute inset-0 bg-white/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 bg-white h-full w-64 shadow-2xl animate-in slide-in-from-left duration-300">
            <button 
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close mobile navigation menu"
              className="absolute top-4 right-4 p-2 bg-slate-50 rounded-xl text-slate-700 hover:text-slate-900 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="pt-16 h-full">
               <SidebarContent lang={lang} pathname={pathname} closeMobile={() => setMobileMenuOpen(false)} user={user} />
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative z-10 w-full min-w-0">
        <div className="sticky top-0 z-30">
          <PortalNav 
            user={user} 
            mobileMenuButton={
              <button 
                aria-label="Open mobile navigation menu"
                className="md:hidden p-2 mr-2 bg-white rounded-lg text-slate-700 hover:text-slate-900 border border-slate-200 transition-colors"
                onClick={() => setMobileMenuOpen(true)}
              >
                <Menu className="h-5 w-5" />
              </button>
            }
          />
        </div>
        
        <main className="p-4 sm:p-6 lg:p-8 flex-1 max-w-6xl mx-auto w-full pb-20">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function ClientPortalLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthPayload | null>(null);

  useEffect(() => {
    const loadUser = () => {
      fetchAuthPayload().then((payload) => {
        setUser(payload);
      });
    };

    loadUser();

    window.addEventListener('profileUpdated', loadUser);
    return () => window.removeEventListener('profileUpdated', loadUser);
  }, []);

  return (
    <LanguageProvider>
      <PortalLayoutInner user={user}>
        {children}
      </PortalLayoutInner>
    </LanguageProvider>
  );
}
