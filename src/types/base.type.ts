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
    /** Assigned by the profile service; absent profiles have student permissions. */
    academicRole?: "student" | "advisor";
    authProvider?: 'local' | 'ftisu';
    ftisuRoles?: string[];
}
