import type { Metadata } from 'next';
import ClientStaffLayout from './ClientStaffLayout';

export const metadata: Metadata = {
  title: 'Support Staff Portal — Chamberly Doctor',
  description: 'Chamberly Support Staff portal.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return <ClientStaffLayout>{children}</ClientStaffLayout>;
}
