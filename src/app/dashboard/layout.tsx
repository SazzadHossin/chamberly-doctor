import { cookies } from 'next/headers';
import type { Metadata } from 'next';
import ClientDashboardLayout from './ClientDashboardLayout';

export const metadata: Metadata = {
  title: 'Dashboard — Chamberly Doctor',
  description: 'Manage your medical chamber, live queue, and appointments on Chamberly.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const initialLang = (cookieStore.get('chamberly_lang')?.value as 'en' | 'bn') || 'en';

  return (
    <ClientDashboardLayout initialLang={initialLang}>
      {children}
    </ClientDashboardLayout>
  );
}
