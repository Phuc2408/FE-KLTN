export interface ILoginResponse {
    success: boolean;
    message: string;
    accessToken: string;
    refreshToken: string;
    userId: string;
}

export interface ILoginRequest {
    email: string;
    password: string;
}

export interface IRegisterRequest {
    fullName: string;
    email: string;
    password: string;
}

export interface IRegisterResponse {
    success: boolean;
    message: string;
    userId: string;
}

export interface IRefreshResponse {
    accessToken: string;
    refreshToken?: string;
}

export interface IMessageResponse {
    success: boolean;
    message: string;
    resetUrl?: string;
}

export interface IForgotPasswordRequest {
    email: string;
}

export interface IResetPasswordRequest {
    token: string;
    password: string;
}
