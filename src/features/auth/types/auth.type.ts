import { IBackendRes } from "@/types/base.type";

export interface ITokenData {
    access_token: string;
    refresh_token: string;
}

export type ILoginResponse = IBackendRes<ITokenData>;
