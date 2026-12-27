import { LanguageProvider } from '@/context/LanguageContext';
import { PortalNav } from '@/components/portal/PortalNav';
import { cookies } from 'next/headers';
import { verifyUserSession } from '@/lib/auth';
import { AuthPayload } from '@/lib/auth-client';

async function getUser(): Promise<AuthPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('token')?.value;
  if (!token) return null;
  try {
    const payload = await verifyUserSession(token);
    return payload as AuthPayload;
  } catch {
    return null;
  }
}

export default async function DrLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  return (
    <LanguageProvider>
      <div className="min-h-screen bg-[#020617] text-slate-900">
        <div className="fixed top-0 left-0 w-full h-full pointer-events-none overflow-hidden z-0">
          <div className="absolute top-[-15%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-blue-500/4 blur-[120px]" />
          <div className="absolute bottom-[-15%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-indigo-500/4 blur-[100px]" />
        </div>
        <PortalNav user={user} />
        <main className="relative z-10 max-w-4xl mx-auto px-4 py-6 pb-12">
          {children}
        </main>
      </div>
    </LanguageProvider>
  );
}
