import { create } from 'zustand';
import { IUser } from '@/types/base.type';

interface AuthState {
    user: IUser | null;
    isAuthenticated: boolean;
    isFetchingUser: boolean;
    setUser: (user: IUser | null) => void;
    setFetching: (status: boolean) => void;
    setLogout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
    user: null,
    isAuthenticated: false,
    isFetchingUser: false,

    setUser: (user) => set({
        user,
        isAuthenticated: !!user,
        isFetchingUser: false
    }),

    setFetching: (status) => set({ isFetchingUser: status }),

    setLogout: () => {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        localStorage.removeItem("isRemember");
        sessionStorage.clear();
        set({ user: null, isAuthenticated: false, isFetchingUser: false });
    },
}));