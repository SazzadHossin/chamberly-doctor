import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://chamberly.doctor"),
  title: {
    default: "Chamberly — Smart Chamber Management & Live Patient Queue in Bangladesh",
    template: "%s | Chamberly",
  },
  description: "Simplify your practice. Chamberly allows BMDC verified doctors in Bangladesh to manage chambers, schedule appointments, and run a real-time live patient queue tracker directly from their phone. No app download needed.",
  keywords: ["chamber management", "doctor chamber software", "live queue tracker", "serial booking bd", "Chamberly", "Bangladesh doctors", "medical booking software", "BMDC verified doctors", "doctor appointments bangladesh"],
  authors: [{ name: "Chamberly Team" }],
  openGraph: {
    title: "Chamberly — Smart Chamber Management & Live Queue Tracker",
    description: "Manage medical chambers and control patient queues in real-time. No app download required for patients or doctors. BMDC verified.",
    url: "https://chamberly.doctor",
    siteName: "Chamberly",
    locale: "bn_BD",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Chamberly — Live Queue & Chamber Management",
    description: "Manage chambers, track patient queue in real-time, and print invoices from your phone.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport = {
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <head suppressHydrationWarning />
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
