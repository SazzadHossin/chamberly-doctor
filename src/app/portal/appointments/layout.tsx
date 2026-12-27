import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'My Appointments — Patient Portal',
  description: 'View and manage your upcoming doctor appointments and live serial tokens on Chamberly.',
};

export default function AppointmentsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
