import axios, { AxiosError, type AxiosInstance, InternalAxiosRequestConfig } from "axios";
import { isMockEnabled } from "./mock/config";
import { mockAdapter } from "./mock/adapter";
import { msg } from "@/lib/i18n";

interface ApiConfig {
    baseURL: string;
    getToken?: () => string | null;
    refreshAccessToken?: () => Promise<string | true | null>;
    onUnauthorized?: () => void;
    prepareRetry?: (request: RetryableRequest) => void;
}

type RetryableRequest = InternalAxiosRequestConfig & { _retry?: boolean };

export function createApi({
    baseURL,
    getToken,
    refreshAccessToken,
    onUnauthorized,
    prepareRetry,
}: ApiConfig): AxiosInstance {
    const api = axios.create({
        baseURL,
        timeout: 20000,
        withCredentials: true,
        // Every endpoint the app calls is live; mock mode answers them all in-browser.
        adapter: isMockEnabled() ? mockAdapter : axios.getAdapter(axios.defaults.adapter),
    });

    api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
        const token = getToken?.();
        if (token) config.headers.set("Authorization", `Bearer ${token}`);
        return config;
    });

    let refreshPromise: Promise<string | true | null> | null = null;

    api.interceptors.response.use(
        (response) => {
            if (response.data?.success === false) return Promise.reject(normalizeApiError(response.data));
            return response.data;
        },
        async (error: AxiosError) => {
            const originalRequest = error.config as RetryableRequest | undefined;

            if (error.response?.status === 401 && originalRequest && !originalRequest._retry && refreshAccessToken) {
                originalRequest._retry = true;
                refreshPromise ??= refreshAccessToken().finally(() => {
                    refreshPromise = null;
                });

                try {
                    const accessToken = await refreshPromise;
                    if (accessToken) {
                        if (typeof accessToken === 'string') originalRequest.headers.set("Authorization", `Bearer ${accessToken}`);
                        else originalRequest.headers.delete('Authorization');
                        prepareRetry?.(originalRequest);
                        return api.request(originalRequest);
                    }
                } catch {
                    // Cleanup and navigation are centralized below.
                }
            }

            if (error.response?.status === 401) onUnauthorized?.();
            return Promise.reject(normalizeApiError(error.response?.data || error));
        }
    );

    return api;
}

function normalizeApiError(value: unknown): unknown {
    if (value && typeof value === 'object' && 'error' in value) {
        const failure = (value as { error?: { code?: string; message?: string; fields?: Record<string, string[]> } }).error;
        if (failure && typeof failure === 'object') {
            return Object.assign(new Error(failure.message || msg("The request failed.")),
                { code: failure.code, fields: failure.fields });
        }
    }
    return value;
}
