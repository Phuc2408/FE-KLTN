import { clientApi } from '@/lib/api-instance';
import { clearSession, markFtisuSession } from '@/lib/auth/session';
import type { IBackendRes, IUser } from '@/types/base.type';
import { isMockEnabled } from '@/lib/mock/config';

export interface FtisuConfiguration {
    enabled: boolean;
    directAuthEnabled: boolean;
    issuer: string;
    redirectUri: string;
    accountUrl: string;
}

export const ftisuService = {
    config: () => isMockEnabled() ? Promise.resolve<FtisuConfiguration>({ enabled: false,
        directAuthEnabled: false, issuer: 'https://lms.ftisu.vn', redirectUri: '', accountUrl: 'https://lms.ftisu.vn/dashboard' })
        : clientApi.get<void, FtisuConfiguration>('/auth/ftisu/config'),
    start(next?: string | null) {
        clearSession();
        const base = process.env.NEXT_PUBLIC_API_URL || '/api';
        const url = new URL(`${base.replace(/\/$/, '')}/auth/ftisu/start`, window.location.origin);
        if (next) url.searchParams.set('next', next);
        window.location.assign(url.toString());
    },
    session: () => clientApi.get<void, IBackendRes<IUser>>('/auth/ftisu/session'),
    async complete() {
        const response = await ftisuService.session();
        if (!response.success || !response.data) throw new Error('Không xác minh được phiên FTISU.');
        markFtisuSession();
        return response.data;
    },
    async login(input: { email: string; password: string }) {
        const response = await clientApi.post<typeof input, IBackendRes<IUser>>('/auth/ftisu/login', input);
        if (!response.success || !response.data) throw new Error('Đăng nhập FTISU chưa hoàn tất.');
        markFtisuSession();
        return response.data;
    },
    register: (input: Record<string, string>) => clientApi.post<Record<string, string>, IBackendRes<unknown>>('/auth/ftisu/register', input),
    forgotPassword: (email: string) => clientApi.post<{ email: string }, IBackendRes<unknown>>('/auth/ftisu/forgot-password', { email }),
    resetPassword: (input: { token: string; new_password: string; confirm_password: string }) =>
        clientApi.post<typeof input, IBackendRes<unknown>>('/auth/ftisu/reset-password', input),
    changePassword: (input: { current_password: string; new_password: string; confirm_password: string }) =>
        clientApi.post<typeof input, IBackendRes<unknown>>('/auth/ftisu/change-password', input),
    me: () => clientApi.get<void, IBackendRes<Record<string, unknown>>>('/auth/ftisu/me'),
    verify: () => clientApi.get<void, IBackendRes<{ active: boolean; status: string }>>('/auth/ftisu/verify'),
};
