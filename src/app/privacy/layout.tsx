import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy — Chamberly Doctor',
  description: 'Privacy Policy outlining data protection, consent mechanisms, and medical record security on Chamberly.',
};

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
