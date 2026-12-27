import type { Metadata } from 'next';
import ClientPortalLayout from './ClientPortalLayout';

export const metadata: Metadata = {
  title: 'Patient Portal — Find BMDC Doctors & Live Queue Tracker',
  description: 'Search BMDC verified specialist doctors in Bangladesh, book chamber appointments, and track your serial number in real-time.',
  openGraph: {
    title: 'Patient Portal — Chamberly',
    description: 'Find verified doctors, book appointments, and track live queue serials in real-time.',
    url: 'https://chamberly.doctor/portal',
    siteName: 'Chamberly',
    locale: 'bn_BD',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Patient Portal — Chamberly',
    description: 'Find verified doctors, book appointments, and track live queue serials.',
  },
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <ClientPortalLayout>{children}</ClientPortalLayout>;
}
