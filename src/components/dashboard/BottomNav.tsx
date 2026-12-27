'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Users, Calendar, Receipt, FileText } from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { NotificationBell } from '@/components/ui/NotificationBell';
import { AuthPayload } from '@/lib/auth-client';

const navTranslations = {
  en: {
    overview: 'Home',
    queue: 'Queue',
    appointments: 'Book',
    rx: 'Rx',
    billing: 'Billing',
    alerts: 'Alerts',
  },
  bn: {
    overview: 'হোম',
    queue: 'সিরিয়াল',
    appointments: 'বুকিং',
    rx: 'প্রেসক্রিপশন',
    billing: 'বিলিং',
    alerts: 'নোটিফিকেশন',
  },
};

const defaultNavItems = [
  { labelKey: 'overview' as const, href: '/dashboard', icon: LayoutDashboard },
  { labelKey: 'queue' as const, href: '/dashboard/queue', icon: Users },
  { labelKey: 'appointments' as const, href: '/dashboard/appointments', icon: Calendar },
  { labelKey: 'rx' as const, href: '/dashboard/prescriptions', icon: FileText },
  { labelKey: 'billing' as const, href: '/dashboard/billing', icon: Receipt },
];

interface BottomNavProps {
  user?: AuthPayload | null;
}

export function BottomNav({ user }: BottomNavProps) {
  const pathname = usePathname();
  const { lang } = useLang();
  const t = navTranslations[lang];

  const [perms, setPerms] = useState<any>(null);
  const isDoctor = user?.role === 'doctor';
  const isAssistant = user?.role === 'assistant';

  useEffect(() => {
    if (isAssistant) {
      fetch('/api/dashboard/assistants/me/permissions')
        .then((res) => res.json())
        .then((data) => {
          if (data.permissions) setPerms(data.permissions);
        })
        .catch(() => {});
    }
  }, [isAssistant]);

  const itemsToRender = defaultNavItems.filter((item) => {
    if (isDoctor) return true;
    if (isAssistant) {
      if (!perms) {
        return item.href === '/dashboard';
      }
      if (item.href === '/dashboard/queue' && !perms.can_manage_queue) return false;
      if (item.href === '/dashboard/appointments' && !perms.can_manage_appointments) return false;
      if (item.href === '/dashboard/prescriptions' && !perms.can_manage_appointments) return false;
      if (item.href === '/dashboard/billing' && !perms.can_collect_billing) return false;
    }
    return true;
  });

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-slate-200 safe-area-pb shadow-lg">
      <div className="flex items-center justify-around px-1 py-2">
        {itemsToRender.map(({ labelKey, href, icon: Icon }) => {
          const isActive =
            href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              suppressHydrationWarning
              className={`flex flex-col items-center justify-center min-w-[56px] py-1 px-2 rounded-xl transition-all ${
                isActive ? 'text-[#2563EB]' : 'text-slate-700 active:text-slate-900'
              }`}
            >
              <div
                className={`p-1.5 rounded-xl mb-0.5 transition-all ${
                  isActive ? 'bg-[#EFF6FF]' : ''
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <span className="text-[10px] font-medium leading-tight">{t[labelKey]}</span>
            </Link>
          );
        })}

        {/* Notification Bell — opens panel upward above the bottom nav */}
        <div className="flex flex-col items-center justify-center min-w-[56px] py-1 px-2">
          <NotificationBell
            endpoint="/api/dashboard/notifications"
            align="right"
            placement="top"
          />
          <span className="text-[10px] font-medium leading-tight text-slate-700 mt-0.5 select-none">
            {t.alerts}
          </span>
        </div>
      </div>
    </nav>
  );
}
