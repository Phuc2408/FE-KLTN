import { clientApi } from "@/lib/api-instance";
import { useAuthStore } from "@/stores/useAuthStore";
import { IUserProfileRes } from "@/types/user.type";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authService } from "../services/auth.service";

const getErrorMessage = (error: unknown) => {
    if (typeof error === "object" && error !== null && "message" in error) {
        return String((error as { message?: unknown }).message || "Login failed. Please try again.");
    }

    return "Login failed. Please try again.";
};

export const useLoginForm = () => {
    const { setUser, setFetching } = useAuthStore();
    const [statusMsg, setStatusMsg] = useState<{ text: string; type: "success" | "error" | null }>({
        text: "", type: null
    });
    const router = useRouter();

    const handleChange = () => {

    }

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        const formEl = e.currentTarget;
        const formData = new FormData(formEl as HTMLFormElement);

        // Extract values safely
        const email = String(formData.get("email") || "");
        const password = String(formData.get("password") || "");
        const isRemember = formData.get("isRemember") === "on"; // checkbox
        console.log(`Email ${email}, Password ${password}, Remember: ${isRemember}`);
        console.log(document.getElementById("loadingIndicator"))
        document.getElementById("loadingIndicator")?.classList.replace("hidden", "inline-block");
        setStatusMsg({ text: "", type: null });
        await new Promise(resolve => setTimeout(resolve, 10000));
        try {
            const res = await authService.login({ email, password });

            const {
                accessToken,
                refreshToken,
                message: loginMsg
            } = res;

            if (accessToken && refreshToken) {
                localStorage.setItem("isRemember", String(isRemember));
                const storage = isRemember ? localStorage : sessionStorage;
                storage.setItem("access_token", accessToken);
                storage.setItem("refresh_token", refreshToken);
            }
            setFetching(true);
            try {
                const { data: userData } = await clientApi.get<void, IUserProfileRes>("/users/profile");
                if (userData) {
                    setUser(userData);
                }
                setStatusMsg({ text: loginMsg || "Login successful!", type: "success" });

                setTimeout(() => {
                    router.push("/dashboard");
                }, 800);

            } catch (profileErr: unknown) {
                console.error("Error when get profile but token is valid", profileErr);
            }
        }
        catch (error: unknown) {
            setStatusMsg({
                text: getErrorMessage(error),
                type: "error"
            });
        } finally {
            document.getElementById("loadingIndicator")?.classList.replace("inline-block", "hidden");
        }
    }
    return {
        statusMsg,
        handleChange,
        handleLogin
    };
};