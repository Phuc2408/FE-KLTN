import axios from "axios";
import { createApi } from "./http";
import { clearSession, getAccessToken, getRefreshToken, isFtisuSession, loginUrlFor, storeSession } from "./auth/session";
import { isMockEnabled } from "./mock/config";
import { mockAdapter } from "./mock/adapter";

const clientBaseUrl = process.env.NEXT_PUBLIC_API_URL || "/api";
const refreshClient = axios.create({
    baseURL: clientBaseUrl,
    timeout: 20000,
    withCredentials: true,
    ...(isMockEnabled() ? { adapter: mockAdapter } : {}),
});

const refreshAccessToken = async () => {
    if (isFtisuSession()) {
        await refreshClient.post('/auth/ftisu/refresh');
        return true as const;
    }
    const refreshToken = getRefreshToken();
    if (!refreshToken) return null;

    const response = await refreshClient.post<{ accessToken: string; refreshToken?: string }>(
        "/auth/refresh",
        { refreshToken }
    );
    storeSession(response.data);
    return response.data.accessToken;
};

export const clientApi = createApi({
    baseURL: clientBaseUrl,
    getToken: getAccessToken,
    refreshAccessToken,
    prepareRetry: (request) => {
        if (request.url !== "/auth/logout" || isFtisuSession()) return;

        const refreshToken = getRefreshToken();
        if (refreshToken) {
            request.data = JSON.stringify({ refreshToken });
        }
    },
    onUnauthorized: () => {
        if (typeof window === "undefined") return;

        clearSession();
        const currentPath = `${window.location.pathname}${window.location.search}`;
        if (!window.location.pathname.startsWith("/auth/")) {
            window.location.href = loginUrlFor(currentPath);
        }
    },
});

export const adminApi = createApi({
    baseURL: process.env.NEXT_PUBLIC_ADMIN_API_URL || "http://localhost:8000/admin",
    getToken: getAccessToken,
    refreshAccessToken,
});
