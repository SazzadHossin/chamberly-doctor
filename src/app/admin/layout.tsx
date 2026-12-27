import type { Metadata } from 'next';
import ClientAdminLayout from './ClientAdminLayout';

export const metadata: Metadata = {
  title: 'Super Admin Portal — Chamberly Doctor',
  description: 'Chamberly Super Admin backoffice management.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <ClientAdminLayout>{children}</ClientAdminLayout>;
}
