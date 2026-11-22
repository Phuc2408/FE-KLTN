"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { getRefreshToken, isFtisuSession, isLocalSession } from "@/lib/auth/session";
import { useAuthStore } from "@/stores/useAuthStore";
import { authService } from "../services/auth.service";
import { useT } from "@/lib/i18n";

/** Ends the session on the server when possible, then always locally, and goes to sign-in. */
export function useSignOut() {
    const { t } = useT();
    const router = useRouter();
    const setLogout = useAuthStore((state) => state.setLogout);

    return useCallback(async () => {
        const refreshToken = getRefreshToken();
        try {
            // A browser session lives in an HttpOnly cookie with no token in storage; only the server can end it.
            if (refreshToken || isFtisuSession() || isLocalSession()) await authService.logout(refreshToken ?? undefined);
        } catch (error) {
            console.error(t("Logout request failed:"), error);
        } finally {
            setLogout();
            router.push("/auth/login");
        }
    }, [router, setLogout, t]);
}
