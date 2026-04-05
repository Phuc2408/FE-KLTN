import { clientApi } from "@/lib/api-instance";
import { ILoginRequest, ILoginResponse, IRegisterRequest, IRegisterResponse } from "../types/auth.type";

export const authService = {
    login: (data: ILoginRequest) => {
        return clientApi.post<ILoginRequest, ILoginResponse>("/auth/login", data);
    },

    register: (data: IRegisterRequest) => {
        return clientApi.post<IRegisterRequest, IRegisterResponse>("/auth/register", data);
    }
};