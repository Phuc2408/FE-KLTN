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