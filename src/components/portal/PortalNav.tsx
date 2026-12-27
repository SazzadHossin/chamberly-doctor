'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Globe, LogOut, User } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { NotificationBell } from '@/components/ui/NotificationBell';
import { useLang } from '@/context/LanguageContext';
import { AuthPayload } from '@/lib/auth-client';

const t = {
  en: { logout: 'Logout' },
  bn: { logout: 'লগআউট' },
};

interface PortalNavProps {
  user: AuthPayload | null;
  mobileMenuButton?: React.ReactNode;
}

export function PortalNav({ user, mobileMenuButton }: PortalNavProps) {
  const router = useRouter();
  const { lang, toggleLang } = useLang();

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }



  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {mobileMenuButton}
          <Link href="/portal" className="md:hidden">
            <Logo size="sm" />
          </Link>
        </div>

        <div className="flex items-center space-x-2">
          {/* Language toggle */}
          <button
            onClick={toggleLang}
            aria-label="Toggle language"
            className="p-2 rounded-lg text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <Globe className="h-4 w-4" />
          </button>

          {/* Live Notifications */}
          {user && (
            <NotificationBell
              endpoint="/api/portal/notifications"
              align="right"
            />
          )}

          {/* User avatar & logout */}
          {user ? (
            <button
              onClick={handleLogout}
              className="flex items-center gap-1 bg-red-50 hover:bg-red-100 border border-red-100 hover:border-red-200 text-red-600 text-xs px-2.5 py-1.5 rounded-xl transition-all font-semibold shadow-sm"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t[lang].logout}</span>
            </button>
          ) : (
            <Link
              href="/login"
              className="p-2 rounded-lg text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <User className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
