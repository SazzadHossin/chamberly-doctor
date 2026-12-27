'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Calendar,
  Building2,
  Receipt,
  Settings,
  LogOut,
  Globe,
  LifeBuoy,
  Shield,
  TrendingUp,
  FileText,
  Contact,
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { NotificationBell } from '@/components/ui/NotificationBell';
import { useTranslation } from '@/context/LanguageContext';
import { AuthPayload } from '@/lib/auth-client';
import { formatNameByLanguage } from '@/lib/name-helper';
import { AssistantDoctorSwitcher } from '@/components/dashboard/AssistantDoctorSwitcher';

interface NavItem {
  labelKey: string;
  href: string;
  icon: React.ElementType;
}

const navItems: NavItem[] = [
  { labelKey: 'dashboard.sidebar.overview', href: '/dashboard', icon: LayoutDashboard },
  { labelKey: 'dashboard.sidebar.queue', href: '/dashboard/queue', icon: Users },
  { labelKey: 'dashboard.sidebar.appointments', href: '/dashboard/appointments', icon: Calendar },
  { labelKey: 'dashboard.sidebar.patients', href: '/dashboard/patients', icon: Contact },
  { labelKey: 'dashboard.sidebar.prescriptions', href: '/dashboard/prescriptions', icon: FileText },
  { labelKey: 'dashboard.sidebar.chambers', href: '/dashboard/chambers', icon: Building2 },
  { labelKey: 'dashboard.sidebar.billing', href: '/dashboard/billing', icon: Receipt },
  { labelKey: 'dashboard.sidebar.reports', href: '/dashboard/reports/earnings', icon: TrendingUp },
  { labelKey: 'dashboard.sidebar.assistants', href: '/dashboard/assistants', icon: Shield },
  { labelKey: 'dashboard.sidebar.settings', href: '/dashboard/settings', icon: Settings },
  { labelKey: 'dashboard.sidebar.support', href: '/dashboard/support', icon: LifeBuoy },
];


interface SidebarProps {
  user: AuthPayload | null;
}

export function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, lang, toggleLang } = useTranslation();
  const [perms, setPerms] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<AuthPayload | null>(user);

  useEffect(() => {
    setCurrentUser(user);
  }, [user]);

  useEffect(() => {
    const handleProfileUpdated = () => {
      import('@/lib/auth-client').then(({ fetchAuthPayload }) => {
        fetchAuthPayload().then((auth) => {
          if (auth) setCurrentUser(auth);
        });
      });
    };
    window.addEventListener('user-profile-updated', handleProfileUpdated);
    return () => {
      window.removeEventListener('user-profile-updated', handleProfileUpdated);
    };
  }, []);

  useEffect(() => {
    if (currentUser?.role === 'assistant' || user?.role === 'assistant') {
      fetch('/api/dashboard/assistants/me/permissions')
        .then(res => res.json())
        .then(data => {
          if (data.permissions) setPerms(data.permissions);
        })
        .catch(() => {});
    }
  }, [currentUser, user]);

  const isDoctor = currentUser?.role === 'doctor';
  const isAssistant = currentUser?.role === 'assistant' || user?.role === 'assistant';
  const roleLabel = isDoctor 
    ? (lang === 'en' ? 'Doctor' : 'ডাক্তার') 
    : (lang === 'en' ? 'Doctor Assistant' : 'ডাক্তার সহকারী');
  
  const nameEn = (currentUser as any)?.nameEn || currentUser?.name || '';
  const nameBn = (currentUser as any)?.nameBn || (currentUser as any)?.full_name_bn || currentUser?.name || '';
  const rawDisplayName = lang === 'bn' ? (nameBn || nameEn) : (nameEn || nameBn);
  const displayName = rawDisplayName ? formatNameByLanguage(rawDisplayName, lang) : (currentUser?.email ?? currentUser?.phone ?? '—');


  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  return (
    <aside className="hidden lg:flex flex-col w-64 xl:w-72 h-screen bg-white border-r border-slate-200 fixed left-0 top-0 z-40">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-slate-200 shrink-0">
        <Logo size="md" />
      </div>

      {/* User info */}
      <div className="px-4 py-4 border-b border-slate-200 shrink-0">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white text-sm font-bold shadow-md shadow-blue-500/20 shrink-0">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">{displayName}</p>
            <p className="text-[11px] text-[#2563EB] font-medium">{roleLabel}</p>
          </div>
        </div>

        <AssistantDoctorSwitcher user={user} />
      </div>

      {/* Nav items */}
      <nav className="flex-1 min-h-0 px-3 py-4 space-y-0.5 overflow-y-auto">
        {navItems
          .filter((item) => {
            // Doctors and Admins see everything. Assistants are strictly prohibited from settings & assistant management.
            if ((item.href === '/dashboard/assistants' || item.href === '/dashboard/settings') && !isDoctor) {
              return false;
            }

            // Apply assistant permissions
            if (isAssistant) {
              // While permissions are still loading, only show overview
              if (!perms) {
                return item.href === '/dashboard';
              }
              if (item.href === '/dashboard/queue' && !perms.can_manage_queue) return false;
              if (item.href === '/dashboard/appointments' && !perms.can_manage_appointments) return false;
              if (item.href === '/dashboard/patients' && !perms.can_manage_appointments) return false;
              if (item.href === '/dashboard/prescriptions' && !perms.can_manage_appointments) return false;
              if (item.href === '/dashboard/chambers' && !perms.can_edit_chamber) return false;
              if (item.href === '/dashboard/billing' && !perms.can_collect_billing) return false;
              if (item.href === '/dashboard/reports/earnings' && !perms.can_view_reports) return false;
              if (item.href === '/dashboard/support' && !perms.can_manage_support) return false;
            }
            return true;
          })
          .map(({ labelKey, href, icon: Icon }) => {
            const isActive =
              href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                suppressHydrationWarning
                className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-50 hover:translate-x-1'
                }`}
              >
                <Icon
                  className={`h-4.5 w-4.5 shrink-0 transition-colors ${
                    isActive ? 'text-white' : 'text-slate-600 group-hover:text-slate-900'
                  }`}
                />
                <span>{t(labelKey)}</span>
              </Link>
            );
          })}
      </nav>

      {/* Bottom actions */}
      <div className="px-3 pb-5 pt-3 border-t border-slate-200 space-y-1 shrink-0">
        {/* Language toggle */}
        <button
          onClick={toggleLang}
          className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-50 hover:translate-x-1 transition-all"
        >
          <Globe className="h-4 w-4 shrink-0 text-slate-600 group-hover:text-slate-900" />
          <span>{lang === 'en' ? 'বাংলায় দেখুন' : 'View in English'}</span>
        </button>

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:text-red-600 hover:bg-red-50 transition-all"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>{t('dashboard.sidebar.logout')}</span>
        </button>
      </div>
    </aside>
  );
}

