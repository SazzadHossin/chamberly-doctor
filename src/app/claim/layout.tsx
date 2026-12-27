import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Doctor Registration & Claim Profile — Chamberly Doctor',
  description: 'Register as a licensed BMDC physician on Chamberly. Digitize your practice, manage appointments, and launch your real-time waiting room queue.',
  openGraph: {
    title: 'Doctor Registration — Chamberly',
    description: 'Register as a licensed BMDC doctor on Chamberly. Digitize your practice, manage appointments, and launch your real-time waiting room queue.',
    url: 'https://chamberly.doctor/claim',
    siteName: 'Chamberly',
    locale: 'bn_BD',
    type: 'website',
  },
};

export default function ClaimLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
