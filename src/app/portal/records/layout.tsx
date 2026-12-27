import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Medical Records & Prescriptions — Patient Portal',
  description: 'Access your digitized prescriptions, medical notes, and consultation history securely.',
};

export default function RecordsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
