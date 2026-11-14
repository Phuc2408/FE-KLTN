import { clientApi } from "@/lib/api-instance";
import { isFtisuSession } from '@/lib/auth/session';
import type {
    IForgotPasswordRequest,
    ILoginRequest,
    ILoginResponse,
    IMessageResponse,
    IRegisterRequest,
    IRegisterResponse,
    IResetPasswordRequest,
} from "../types/auth.type";

export const authService = {
    login: (data: ILoginRequest) => {
        return clientApi.post<ILoginRequest, ILoginResponse>("/auth/login", data);
    },

    register: (data: IRegisterRequest) => {
        return clientApi.post<IRegisterRequest, IRegisterResponse>("/auth/register", data);
    },

    forgotPassword: (data: IForgotPasswordRequest) =>
        clientApi.post<IForgotPasswordRequest, IMessageResponse>("/auth/forgot-password", data),

    resetPassword: (data: IResetPasswordRequest) =>
        clientApi.post<IResetPasswordRequest, IMessageResponse>("/auth/reset-password", data),

    logout: (refreshToken?: string) => isFtisuSession()
        ? clientApi.post<void, void>('/auth/ftisu/logout')
        : clientApi.post<{ refreshToken: string }, void>("/auth/logout", { refreshToken: refreshToken || '' }),
};
