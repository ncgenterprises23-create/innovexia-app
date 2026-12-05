'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ensureSessionId } from '@/utils/session';
import { isOutsourceUser } from '@/lib/portalAccess';
import {
  CrmPipelineHostProvider,
  OUTSOURCE_CRM_HOST_CONFIG,
} from '@/components/crm-pipeline/CrmPipelineHostContext';
import { CrmPipelinePortalChromeProvider } from '@/components/crm-pipeline/CrmPipelinePortalChromeContext';
import { CrmPipelinePageContent } from '@/app/crm-pipeline/page';
import { CircleUser, LogOut } from 'lucide-react';

type AuthUser = {
  username?: string;
  full_name?: string;
};

export default function OutsourcePortalPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const sessionId = ensureSessionId();
        const response = await fetch('/api/auth', { headers: { 'x-session-id': sessionId } });
        const data = await response.json();

        if (!response.ok || !data.authenticated) {
          router.replace('/login');
          return;
        }

        if (!isOutsourceUser(data.user?.role_name)) {
          router.replace('/dashboard');
          return;
        }

        setUser(data.user);
      } catch {
        router.replace('/login');
      } finally {
        setChecking(false);
      }
    };

    void checkAuth();
  }, [router]);

  const handleLogout = () => {
    router.push('/login');
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-gray-950">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Loading outsource workspace…</p>
      </div>
    );
  }

  if (!user) return null;

  const displayName = user.full_name || user.username || 'Outsource user';

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-gray-950 font-sans flex flex-col">
      <CrmPipelinePortalChromeProvider
        value={{
          toolbarEnd: (
            <>
              <span
                className="inline-flex items-center gap-2 max-w-[11rem] sm:max-w-[14rem] pl-2.5 pr-3 py-1.5 rounded-full bg-[var(--theme-light)] dark:bg-slate-800/80 border border-[var(--theme-primary)]/20 text-slate-800 dark:text-slate-100 text-sm font-semibold"
                title={displayName}
              >
                <CircleUser size={18} strokeWidth={2} className="shrink-0 text-[var(--theme-primary)]" />
                <span className="truncate">{displayName}</span>
              </span>
              <button
                type="button"
                onClick={handleLogout}
                title="Log out"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold text-slate-700 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-600 shadow-sm hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors"
              >
                <LogOut size={16} strokeWidth={2.25} className="text-slate-600 dark:text-slate-300" />
                <span>Logout</span>
              </button>
            </>
          ),
        }}
      >
        <CrmPipelineHostProvider config={OUTSOURCE_CRM_HOST_CONFIG}>
          <CrmPipelinePageContent />
        </CrmPipelineHostProvider>
      </CrmPipelinePortalChromeProvider>
    </div>
  );
}