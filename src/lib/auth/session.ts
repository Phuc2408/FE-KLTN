export interface SessionTokens {
    accessToken: string;
    refreshToken?: string;
}

const ACCESS_TOKEN_KEY = "access_token";
const REFRESH_TOKEN_KEY = "refresh_token";
const REMEMBER_KEY = "isRemember";

const canUseBrowserStorage = () => typeof window !== "undefined";

export const getAccessToken = () => {
    if (!canUseBrowserStorage()) return null;
    return localStorage.getItem(ACCESS_TOKEN_KEY) || sessionStorage.getItem(ACCESS_TOKEN_KEY);
};

export const getRefreshToken = () => {
    if (!canUseBrowserStorage()) return null;
    return localStorage.getItem(REFRESH_TOKEN_KEY) || sessionStorage.getItem(REFRESH_TOKEN_KEY);
};

export const hasSession = () => Boolean(getAccessToken() || getRefreshToken());

export const storeSession = (tokens: SessionTokens, remember?: boolean) => {
    if (!canUseBrowserStorage()) return;

    const keepSession = remember ?? localStorage.getItem(REMEMBER_KEY) === "true";
    const target = keepSession ? localStorage : sessionStorage;
    const stale = keepSession ? sessionStorage : localStorage;

    stale.removeItem(ACCESS_TOKEN_KEY);
    stale.removeItem(REFRESH_TOKEN_KEY);
    target.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
    if (tokens.refreshToken) target.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
    localStorage.setItem(REMEMBER_KEY, String(keepSession));
    window.dispatchEvent(new Event("auth-session-change"));
};

export const clearSession = () => {
    if (!canUseBrowserStorage()) return;
    for (const storage of [localStorage, sessionStorage]) {
        storage.removeItem(ACCESS_TOKEN_KEY);
        storage.removeItem(REFRESH_TOKEN_KEY);
    }
    localStorage.removeItem(REMEMBER_KEY);
    window.dispatchEvent(new Event("auth-session-change"));
};

export const safeInternalPath = (value: string | null, fallback = "/dashboard") =>
    value?.startsWith("/") && !value.startsWith("//") ? value : fallback;

export const loginUrlFor = (path: string) => {
    const next = safeInternalPath(path, "/dashboard");
    return `/auth/login?next=${encodeURIComponent(next)}`;
};
