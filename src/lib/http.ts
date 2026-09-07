import axios, { AxiosError, type AxiosInstance, InternalAxiosRequestConfig } from "axios";
import { isMockEnabled } from "./mock/config";
import { mockAdapter } from "./mock/adapter";

// Định nghĩa kiểu cho các tham số cấu hình
interface ApiConfig {
    baseURL: string;
    getToken?: () => string | null;
    onUnauthorized?: () => void;
}

export function createApi({
    baseURL,
    getToken,
    onUnauthorized,
}: ApiConfig): AxiosInstance {
    const api = axios.create({
        baseURL,
        timeout: 20000,
        // withCredentials: true, // Quan trọng nếu dùng Cookie/CORS

        // Mock mode swaps only the transport, so interceptors, services and
        // error handling below run exactly as they do against the real gateway.
        ...(isMockEnabled() ? { adapter: mockAdapter } : {}),
    });

    // --- REQUEST INTERCEPTOR ---
    api.interceptors.request.use(
        (config: InternalAxiosRequestConfig) => {
            const token = getToken ? getToken() : null;
            if (token && config.headers) {
                config.headers["Authorization"] = `Bearer ${token}`;
            }
            return config;
        },
        (error) => Promise.reject(error)
    );

    // --- RESPONSE INTERCEPTOR ---
    api.interceptors.response.use(
        (res) => {
            // Ưu điểm: Lột vỏ Axios để lấy Object của Backend {status, message, data}
            // Không lột quá sâu để Hook vẫn lấy được 'message'
            return res.data;
        },
        async (error: AxiosError) => {
            // Xử lý khi lỗi (4xx, 5xx)
            if (error?.response?.status === 401) {
                onUnauthorized?.();
            }

            // Trả về lỗi đã được gọt sạch từ Backend {message, error, status}
            return Promise.reject(error.response?.data || error);
        }
    );

    return api;
}