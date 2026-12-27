import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign In — Chamberly Doctor',
  description: 'Log in to your Chamberly account to manage chambers, patient queues, or view appointments.',
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
