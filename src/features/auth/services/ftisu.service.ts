import { clientApi } from '@/lib/api-instance';
import { clearSession, markFtisuSession, safeInternalPath } from '@/lib/auth/session';
import type { IBackendRes, IUser } from '@/types/base.type';
import { isMockEnabled } from '@/lib/mock/config';
import { msg } from '@/lib/i18n';

export interface FtisuConfiguration {
    enabled: boolean;
    directAuthEnabled: boolean;
    issuer: string;
    redirectUri: string;
    accountUrl: string;
}

async function requireSuccess<T>(request: Promise<IBackendRes<T>>, message: string) {
    const response = await request;
    if (!response.success) throw new Error(response.message || message);
    return response;
}

export const ftisuService = {
    config: () => isMockEnabled() ? Promise.resolve<FtisuConfiguration>({ enabled: false,
        directAuthEnabled: false, issuer: 'https://lms.ftisu.vn', redirectUri: '', accountUrl: 'https://lms.ftisu.vn/dashboard' })
        : clientApi.get<void, FtisuConfiguration>('/auth/ftisu/config'),
    start(next?: string | null) {
        clearSession();
        const base = process.env.NEXT_PUBLIC_API_URL || '/api';
        const url = new URL(`${base.replace(/\/$/, '')}/auth/ftisu/start`, window.location.origin);
        if (next) url.searchParams.set('next', safeInternalPath(next));
        window.location.assign(url.toString());
    },
    session: () => clientApi.get<void, IBackendRes<IUser>>('/auth/ftisu/session'),
    async link(next = '/profile') {
        const response = await requireSuccess(clientApi.post<{ next: string }, IBackendRes<{ authorizationUrl: string }>>(
            '/auth/ftisu/link/start', { next: safeInternalPath(next) }), msg("Could not start linking FTISU."));
        if (!response.data?.authorizationUrl) throw new Error(msg("The FTISU authorisation address is missing."));
        const config = await ftisuService.config();
        const destination = new URL(response.data.authorizationUrl);
        if (destination.origin !== new URL(config.issuer).origin || destination.username || destination.password) {
            throw new Error(msg("The FTISU authorisation address is invalid."));
        }
        window.location.assign(destination.toString());
    },
    async complete() {
        const response = await ftisuService.session();
        if (!response.success || !response.data) throw new Error(msg("Could not verify the FTISU session."));
        markFtisuSession();
        return response.data;
    },
    async login(input: { email: string; password: string }) {
        const response = await clientApi.post<typeof input, IBackendRes<IUser>>('/auth/ftisu/login', input);
        if (!response.success || !response.data) throw new Error(msg("The FTISU sign-in did not complete."));
        markFtisuSession();
        return response.data;
    },
    register: (input: Record<string, string>) => requireSuccess(
        clientApi.post<Record<string, string>, IBackendRes<unknown>>('/auth/ftisu/register', input),
        msg("The FTISU sign-up did not complete."),
    ),
    forgotPassword: (email: string) => requireSuccess(
        clientApi.post<{ email: string }, IBackendRes<unknown>>('/auth/ftisu/forgot-password', { email }),
        msg("The FTISU password recovery request did not complete."),
    ),
    resetPassword: (input: { token: string; new_password: string; confirm_password: string }) =>
        requireSuccess(clientApi.post<typeof input, IBackendRes<unknown>>('/auth/ftisu/reset-password', input),
            msg("The FTISU password reset did not complete.")),
    changePassword: (input: { current_password: string; new_password: string; confirm_password: string }) =>
        requireSuccess(clientApi.post<typeof input, IBackendRes<unknown>>('/auth/ftisu/change-password', input),
            msg("The FTISU password change did not complete.")),
    me: () => clientApi.get<void, IBackendRes<Record<string, unknown>>>('/auth/ftisu/me'),
    verify: () => clientApi.get<void, IBackendRes<{ active: boolean; status: string }>>('/auth/ftisu/verify'),
};
