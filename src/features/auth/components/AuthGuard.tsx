"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { clientApi } from "@/lib/api-instance";
import { hasSession, loginUrlFor } from "@/lib/auth/session";
import { useAuthStore } from "@/stores/useAuthStore";
import type { IUserProfileRes } from "@/types/user.type";
import { useT } from "@/lib/i18n";

export function AuthGuard({ children, role }: { children: ReactNode; role?: "user" | "admin" }) {
    const { t } = useT();
    const router = useRouter();
    const pathname = usePathname();
    const { user, setUser, setFetching } = useAuthStore();
    const [ready, setReady] = useState(false);

    useEffect(() => {
        let active = true;

        const verify = async () => {
            if (!hasSession()) {
                router.replace(loginUrlFor(`${pathname}${window.location.search}`));
                return;
            }

            if (user && (!role || user.role === role)) {
                setReady(true);
                return;
            }

            setFetching(true);
            try {
                const response = await clientApi.get<void, IUserProfileRes>("/users/profile");
                if (!active || !response.data) return;
                setUser(response.data);
                if (role && response.data.role !== role) {
                    router.replace("/dashboard");
                    return;
                }
                setReady(true);
            } catch {
                if (active) setFetching(false);
            }
        };

        void verify();
        return () => { active = false; };
    }, [pathname, role, router, setFetching, setUser, user]);

    if (!ready) {
        return (
            <div className="grid min-h-dvh place-items-center bg-canvas" role="status">
                <div className="size-8 animate-spin rounded-full border-2 border-brand-soft border-t-brand" />
                <span className="sr-only">{t("Checking your session")}</span>
            </div>
        );
    }

    return children;
}
