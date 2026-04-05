export interface IBackendRes<T> {
    success: boolean;
    message: string;
    data?: T;
}


export interface IUser {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role: "user" | "admin";
}