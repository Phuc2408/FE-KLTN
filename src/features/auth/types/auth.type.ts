import { IBackendRes, IUser } from "@/types/base.type";

export interface ITokenData {
    access_token: string;
    refresh_token: string;
}

export type ILoginResponse = IBackendRes<ITokenData>;

export interface IRegisterRequest {
    first_name: string;
    last_name: string;
    email: string;
    password: string;
}

export type IRegisterResponse = IBackendRes<IUser>;