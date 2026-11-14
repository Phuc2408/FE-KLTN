/** FTISU /api/v1/openapi.json. App project/profile types remain separate. */
export type IdentityRole = 'Admin' | 'Staff' | 'Lecturer' | 'Student';
export interface IdentityUser {
    id?: string;
    email?: string | null;
    full_name?: string | null;
    roles?: IdentityRole[];
    permissions?: string[];
}
export interface AuthEnvelope<T> { success: true; data: T }
export interface TokenSet {
    access_token: string;
    refresh_token: string;
    token_type: 'Bearer';
    expires_in: number;
    scope: string;
    id_token?: string;
}
export interface ILoginRequest { client_id: string; email: string; password: string; scope?: string; client_secret?: string }
export type ILoginResponse = AuthEnvelope<TokenSet & { user: IdentityUser }>;
export interface IRegisterRequest {
    client_id: string;
    client_secret?: string;
    student_code: string;
    email_kind: 'UIT' | 'PERSONAL';
    personal_email?: string;
    full_name: string;
    password: string;
    confirm_password: string;
}
export interface IMessageResponse { message: string }
export type IRegisterResponse = AuthEnvelope<IMessageResponse>;
export type IRefreshResponse = AuthEnvelope<TokenSet>;
export interface IForgotPasswordRequest { email: string }
export interface IResetPasswordRequest { token: string; new_password: string; confirm_password: string }
export interface IChangePasswordRequest { current_password: string; new_password: string; confirm_password: string }
