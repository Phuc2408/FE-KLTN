"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { getRefreshToken } from "@/lib/auth/session";
import { useAuthStore } from "@/stores/useAuthStore";
import { authService } from "../services/auth.service";

/** Ends the session on the server when possible, then always locally, and goes to sign-in. */
export function useSignOut() {
    const router = useRouter();
    const setLogout = useAuthStore((state) => state.setLogout);

    return useCallback(async () => {
        const refreshToken = getRefreshToken();
        try {
            if (refreshToken) await authService.logout(refreshToken);
        } catch (error) {
            console.error("Logout request failed:", error);
        } finally {
            setLogout();
            router.push("/auth/login");
        }
    }, [router, setLogout]);
}
