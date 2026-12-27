import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Waiting Room Live Queue Display',
  description: 'Live patient queue tracker TV display board for medical chambers.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function TvDisplayLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
