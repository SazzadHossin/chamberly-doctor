import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Live Queue Tracker — Patient Portal',
  description: 'Real-time patient serial tracking for your doctor appointment without waiting in chamber lobbies.',
};

export default function LiveQueueLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
