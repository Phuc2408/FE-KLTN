import type { IUser } from "@/types/base.type";

const MOCK_USER_KEY = "kltn-mock-user-v1";
const MOCK_ADMIN_EMAIL = "admin@ftisu.vn";
const MOCK_ADMIN_ID = "000000000000000000000099";

export const DEFAULT_MOCK_USER: IUser = {
    id: "000000000000000000000001",
    first_name: "Phúc",
    last_name: "Phạm",
    email: "phamphuc240804@gmail.com",
    role: "user",
};

const idFromEmail = (email: string) => {
    let hash = 2166136261;
    for (let index = 0; index < email.length; index += 1) {
        hash ^= email.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }

    const chunk = (hash >>> 0).toString(16).padStart(8, "0");
    return `${chunk}${chunk}${chunk}`.slice(0, 24);
};

const nameFromEmail = (email: string) => {
    const localPart = email.split("@")[0] || "mock user";
    const words = localPart
        .split(/[._+-]+/)
        .map((word) => word.trim())
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1));

    return {
        first_name: words[0] || "Mock",
        last_name: words.slice(1).join(" ") || "User",
    };
};

export const getMockUser = (): IUser => {
    if (typeof window === "undefined") {
        return DEFAULT_MOCK_USER;
    }

    try {
        const raw = window.localStorage.getItem(MOCK_USER_KEY);
        return raw ? { ...DEFAULT_MOCK_USER, ...JSON.parse(raw) } : DEFAULT_MOCK_USER;
    } catch {
        return DEFAULT_MOCK_USER;
    }
};

export const setMockUserFromEmail = (rawEmail: string): IUser => {
    const email = rawEmail.trim().toLowerCase();
    const isAdmin = email === MOCK_ADMIN_EMAIL;
    const user: IUser = {
        id: isAdmin ? MOCK_ADMIN_ID : idFromEmail(email),
        email,
        role: isAdmin ? "admin" : "user",
        ...(isAdmin ? { first_name: "Lab", last_name: "Administrator" } : nameFromEmail(email)),
    };

    if (typeof window !== "undefined") {
        window.localStorage.setItem(MOCK_USER_KEY, JSON.stringify(user));
    }

    return user;
};

export const setMockUser = (user: IUser): IUser => {
    if (typeof window !== "undefined") {
        window.localStorage.setItem(MOCK_USER_KEY, JSON.stringify(user));
    }
    return user;
};
