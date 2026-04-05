import { createApi } from "./http";
import { useAuthStore } from "@/stores/useAuthStore";

// Instance dành cho client thông thường
export const clientApi = createApi({
    // Next.js dùng process.env
    baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api",

    getToken: () => {
        // Ưu tiên lấy từ localStorage (Remember me) rồi mới đến sessionStorage
        return localStorage.getItem("access_token") || sessionStorage.getItem("access_token");
    },

    onUnauthorized: () => {
        // Dọn dẹp Store và đẩy về Login
        localStorage.clear();
        sessionStorage.clear();

        // Nếu muốn gọi logout từ Zustand (tùy biến theo store của bạn)
        // useAuthStore.getState().setLogout(); 

        if (typeof window !== "undefined") {
            window.location.href = "/auth/login";
        }
    },
});

// Bạn có thể dễ dàng tạo thêm Admin API nếu Microservices tách riêng cổng
export const adminApi = createApi({
    baseURL: process.env.NEXT_PUBLIC_ADMIN_API_URL || "http://localhost:8000/admin",
    getToken: () => localStorage.getItem("admin_access_token"),
});