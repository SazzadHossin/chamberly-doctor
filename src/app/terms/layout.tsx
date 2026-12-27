import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms & Conditions — Chamberly Doctor',
  description: 'Terms and Conditions governing the use of Chamberly doctor chamber management and patient queue platform.',
};

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
