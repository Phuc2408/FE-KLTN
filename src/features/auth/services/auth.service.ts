import { clientApi } from "@/lib/api-instance";
import { isFtisuSession, isLocalSession } from '@/lib/auth/session';
import type { IUser } from '@/types/base.type';
import { getAuthConfiguration } from '@/lib/auth/configuration';
import type {
    IForgotPasswordRequest,
    ILoginRequest,
    ILoginResponse,
    IMessageResponse,
    IRegisterRequest,
    IRegisterResponse,
    IResetPasswordRequest,
    AuthEnvelope,
    IdentityUser,
    IChangePasswordRequest,
} from "../types/auth.type";
import { msg } from "@/lib/i18n";

export const authService = {
    async login(data: Omit<ILoginRequest, 'client_id'>, remember = false) {
        const configuration = await getAuthConfiguration();
        if (configuration.provider === 'ftisu') throw new Error(msg("Choose Continue with FTISU."));
        return clientApi.post<ILoginRequest, ILoginResponse>("/v1/auth/login", { ...data, client_id: configuration.local_client_id },
            { headers: { 'x-aio-remember': String(remember) } });
    },

    async register(data: Omit<IRegisterRequest, 'client_id'>) {
        const configuration = await getAuthConfiguration();
        if (configuration.provider === 'ftisu') throw new Error(msg("Accounts are created and managed at FTISU."));
        return clientApi.post<IRegisterRequest, IRegisterResponse>("/v1/auth/register", { ...data, client_id: configuration.local_client_id });
    },

    forgotPassword: (data: IForgotPasswordRequest) =>
        clientApi.post<IForgotPasswordRequest, IMessageResponse>("/v1/auth/forgot-password", data),

    resetPassword: (data: IResetPasswordRequest) =>
        clientApi.post<IResetPasswordRequest, AuthEnvelope<IMessageResponse>>("/v1/auth/reset-password", data),

    me: () => clientApi.get<void, AuthEnvelope<IdentityUser>>('/v1/auth/me'),
    localSession: () => clientApi.get<void, AuthEnvelope<IUser>>('/auth/local/session'),
    changePassword: (data: IChangePasswordRequest) =>
        clientApi.post<IChangePasswordRequest, AuthEnvelope<IMessageResponse>>('/v1/auth/change-password', data),

    async logout(refreshToken?: string) {
        if (isFtisuSession()) return clientApi.post<void, void>('/auth/ftisu/logout');
        if (isLocalSession()) return clientApi.post('/auth/local/logout');
        const configuration = await getAuthConfiguration();
        return clientApi.post('/v1/auth/logout', { refresh_token: refreshToken, client_id: configuration.local_client_id });
    },
};
