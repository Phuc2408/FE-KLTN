export interface SessionTokens {
    accessToken: string;
    refreshToken?: string;
}

const ACCESS_TOKEN_KEY = "access_token";
const REFRESH_TOKEN_KEY = "refresh_token";
const REMEMBER_KEY = "isRemember";
const PROVIDER_KEY = "auth_provider";

const canUseBrowserStorage = () => typeof window !== "undefined";
const providerHint = () => canUseBrowserStorage() ? localStorage.getItem(PROVIDER_KEY) : null;

export const getAccessToken = () => {
    if (!canUseBrowserStorage()) return null;
    if (providerHint() === 'local' || providerHint() === 'ftisu') return null;
    return localStorage.getItem(ACCESS_TOKEN_KEY) || sessionStorage.getItem(ACCESS_TOKEN_KEY);
};

export const getRefreshToken = () => {
    if (!canUseBrowserStorage()) return null;
    if (providerHint() === 'local' || providerHint() === 'ftisu') return null;
    return localStorage.getItem(REFRESH_TOKEN_KEY) || sessionStorage.getItem(REFRESH_TOKEN_KEY);
};

/** A display/bootstrapping hint only. The HttpOnly cookie is verified by BE. */
export const isFtisuSession = () => canUseBrowserStorage() && localStorage.getItem(PROVIDER_KEY) === 'ftisu';
export const isLocalSession = () => providerHint() === 'local';
export const hasSession = () => Boolean(isFtisuSession() || isLocalSession() || getAccessToken() || getRefreshToken());

export const markLocalSession = (remember = false) => {
    if (!canUseBrowserStorage()) return;
    clearSession();
    localStorage.setItem(PROVIDER_KEY, 'local');
    localStorage.setItem(REMEMBER_KEY, String(remember));
    window.dispatchEvent(new Event('auth-session-change'));
};

export const markFtisuSession = () => {
    if (!canUseBrowserStorage()) return;
    clearSession();
    localStorage.setItem(PROVIDER_KEY, 'ftisu');
    window.dispatchEvent(new Event('auth-session-change'));
};

export const storeSession = (tokens: SessionTokens, remember?: boolean) => {
    if (!canUseBrowserStorage()) return;
    localStorage.removeItem(PROVIDER_KEY);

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
    localStorage.removeItem(PROVIDER_KEY);
    window.dispatchEvent(new Event("auth-session-change"));
};

export const safeInternalPath = (value: string | null, fallback = "/dashboard") =>
    value?.startsWith("/") && value.length <= 2048 && !value.startsWith("//") && !value.includes('\\') &&
    !/%2f|%5c|%00/i.test(value) && ![...value].some(character => character.charCodeAt(0) <= 32)
        ? value : fallback;

export const loginUrlFor = (path: string) => {
    const next = safeInternalPath(path, "/dashboard");
    return `/auth/login?next=${encodeURIComponent(next)}`;
};
