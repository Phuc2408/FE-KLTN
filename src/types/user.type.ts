import { IBackendRes, IUser } from "./base.type";

export type IUserProfileRes = IBackendRes<IUser>;

export type IUserListRes = IBackendRes<IUser[]>;