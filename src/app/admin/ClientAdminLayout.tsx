'use client';

import { LanguageProvider } from '@/context/LanguageContext';
import { AdminSidebar } from '@/components/admin/AdminSidebar';

export default function ClientAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <AdminSidebar />

        <main className="lg:ml-64 min-h-screen flex flex-col pt-14 lg:pt-0 bg-slate-50">
          <div className="fixed top-0 left-0 w-full h-full pointer-events-none overflow-hidden z-0">
            {/* Ambient glow removed for light mode */}
          </div>
          <div className="relative z-10 flex-1 px-4 sm:px-6 py-5 sm:py-6">
            {children}
          </div>
        </main>
      </div>
    </LanguageProvider>
  );
}
