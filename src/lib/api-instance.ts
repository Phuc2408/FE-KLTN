import axios from "axios";
import { createApi } from "./http";
import { clearSession, getAccessToken, getRefreshToken, isFtisuSession, isLocalSession, loginUrlFor, markLocalSession } from "./auth/session";
import { isMockEnabled } from "./mock/config";
import { mockAdapter } from "./mock/adapter";
import { getAuthConfiguration } from './auth/configuration';
import type { IRefreshResponse } from '@/features/auth/types/auth.type';
import { msg } from '@/lib/i18n';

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
    if (isLocalSession()) {
        await refreshClient.post('/auth/local/refresh');
        return true as const;
    }
    const refreshToken = getRefreshToken();
    if (!refreshToken) return null;

    const configuration = await getAuthConfiguration();
    const remember = typeof window !== 'undefined' && localStorage.getItem('isRemember') === 'true';
    const response = await refreshClient.post<IRefreshResponse>(
        "/v1/auth/refresh",
        { refresh_token: refreshToken, client_id: configuration.local_client_id },
        { headers: { 'x-aio-remember': String(remember) } },
    );
    if (!response.data.success || !response.data.data.access_token || !response.data.data.refresh_token) throw new Error(msg("Invalid refresh response"));
    await refreshClient.get('/auth/local/session');
    markLocalSession(remember);
    return true as const;
};

export const clientApi = createApi({
    baseURL: clientBaseUrl,
    getToken: getAccessToken,
    refreshAccessToken,
    prepareRetry: (request) => {
        if (request.url !== "/v1/auth/logout" || isFtisuSession()) return;

        const refreshToken = getRefreshToken();
        if (refreshToken) {
            const data = typeof request.data === 'string' ? JSON.parse(request.data) : request.data;
            request.data = JSON.stringify({ ...data, refresh_token: refreshToken });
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
