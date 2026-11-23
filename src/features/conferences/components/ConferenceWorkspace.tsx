'use client';

import { createContext, useContext, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/useAuthStore';
import { useT } from '@/lib/i18n';

const AdministrationContext = createContext(false);

export function AdminConferenceWorkspace({ children }: { children: React.ReactNode }) {
    return <AdministrationContext.Provider value={true}>{children}</AdministrationContext.Provider>;
}

export function useConferenceWorkspace() {
    const administration = useContext(AdministrationContext);
    return { administration, basePath: administration ? '/admin/conferences' : '/conferences' };
}

/** Keep old links and notifications usable while Admin manages everything in its console. */
export function ParticipantConferenceWorkspace({ children }: { children: React.ReactNode }) {
    const { t } = useT();
    const user = useAuthStore((state) => state.user);
    const pathname = usePathname();
    const router = useRouter();
    const isAdmin = user?.role === 'admin';

    useEffect(() => {
        if (isAdmin) {
            const target = pathname.startsWith('/conferences/join/')
                ? '/admin/conferences'
                : `/admin${pathname}${window.location.search}`;
            router.replace(target);
        }
    }, [isAdmin, pathname, router]);

    if (isAdmin) return <div role="status" className="grid min-h-dvh place-items-center bg-canvas text-sm text-ink-muted">{t("Opening conference management…")}</div>;
    return children;
}
