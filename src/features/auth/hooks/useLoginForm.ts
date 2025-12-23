import { clientApi } from "@/lib/api-instance";
import { useAuthStore } from "@/stores/useAuthStore";
import { ILoginResponse } from "@/features/auth/types/auth.type";
import { IUserProfileRes } from "@/types/user.type";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface ILoginRequest {
    email: string;
    password: string;
    isRemember: boolean;
}

export const useLoginForm = () => {
    const { setUser, setFetching } = useAuthStore();
    const [form, setForm] = useState<ILoginRequest>({
        email: "",
        password: "",
        isRemember: false,
    });
    const [loading, setLoading] = useState(false);
    const [statusMsg, setStatusMsg] = useState<{ text: string; type: "success" | "error" | null }>({
        text: "", type: null
    });
    const router = useRouter();

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value, type, checked } = e.target;
        setForm((prev) => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value,
        }));
    }

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setStatusMsg({ text: "", type: null });

        try {
            const { data: tokenData, message: loginMsg } = await clientApi.post<ILoginRequest, ILoginResponse>(
                "/auth/login",
                form
            );
            if (tokenData) {
                localStorage.setItem("isRemember", String(form.isRemember));
                const storage = form.isRemember ? localStorage : sessionStorage;
                storage.setItem("access_token", tokenData.access_token);
                storage.setItem("refresh_token", tokenData.refresh_token);
            }
            setFetching(true);
            try {
                const { data: userData } = await clientApi.get<any, IUserProfileRes>("/users/profile");
                if (userData) {
                    setUser(userData);
                }
                setStatusMsg({ text: loginMsg || "Login successful!", type: "success" });

                setTimeout(() => {
                    router.push("/dashboard");
                }, 800);

            } catch (profileErr) {
                console.error("Error when get profile but token is valid", profileErr);
            }
        }
        catch (error: any) {
            setStatusMsg({
                text: error?.message || "Login failed. Please try again.",
                type: "error"
            });
        } finally {
            setLoading(false);
        }
    }
    return {
        form,
        loading,
        statusMsg,
        handleChange,
        handleLogin
    };
};