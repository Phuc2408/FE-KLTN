import { clientApi } from "@/lib/api-instance";
import { useAuthStore } from "@/stores/useAuthStore";
import { IUserProfileRes } from "@/types/user.type";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authService } from "../services/auth.service";
import { markLocalSession } from '@/lib/auth/session';
import { msg, useT } from '@/lib/i18n';

const getErrorMessage = (error: unknown) => {
    if (typeof error === "object" && error !== null && "message" in error) {
        return String((error as { message?: unknown }).message || msg("Login failed. Please try again."));
    }

    return msg("Login failed. Please try again.");
};

export const useLoginForm = () => {
    const { t } = useT();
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
        document.getElementById("loadingIndicator")?.classList.replace("hidden", "inline-block");
        setStatusMsg({ text: "", type: null });
        try {
            await authService.login({ email, password }, isRemember);
            await authService.localSession();
            markLocalSession(isRemember);
            setFetching(true);
            try {
                const { data: userData } = await clientApi.get<void, IUserProfileRes>("/users/profile");
                if (userData) {
                    setUser(userData);
                }
                setStatusMsg({ text: t("Login successful!"), type: "success" });

                setTimeout(() => {
                    router.push("/dashboard");
                }, 800);

            } catch (profileErr: unknown) {
                console.error(t("Error when get profile but token is valid"), profileErr);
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
