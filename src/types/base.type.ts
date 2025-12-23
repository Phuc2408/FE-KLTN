export interface IBackendRes<T> {
    status: number | string;
    message: string;
    data: T | null;
    error?: any;
}

export interface IUser {
    first_name: string;
    last_name: string;
    email: string;
    role: "user" | "admin";
}