import { useState } from "react";
import { IRegisterRequest } from "../types/auth.type";
import { useRouter } from "next/navigation";
import { authService } from "../services/auth.service";
import { withNext } from "./useNextPath";

const getErrorMessage = (error: unknown) => {
    if (typeof error === "object" && error !== null && "message" in error) {
        return String((error as { message?: unknown }).message || "Registration failed");
    }

    return "Registration failed";
};

/** `next` survives registration so an invite link still lands after signing in. */
export const useRegisterForm = (next: string | null = null) => {
    const [form, setForm] = useState({
        firstName: "",
        lastName: "",
        email: "",
        password: "",
    });
    const [loading, setLoading] = useState(false);
    const [statusMsg, setStatusMsg] = useState<{ text: string; type: "success" | "error" | null }>({
        text: "", type: null
    });
    const router = useRouter();

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
    };

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setStatusMsg({ text: "", type: null });

        try {
            const payload: IRegisterRequest = {
                fullName: `${form.firstName} ${form.lastName}`.trim(),
                email: form.email,
                password: form.password,
            };

            const res = await authService.register(payload);
            setStatusMsg({ text: res.message || "Register successful!", type: "success" });

            setTimeout(() => router.push(withNext("/auth/login", next)), 1500);
        } catch (error: unknown) {
            setStatusMsg({
                text: getErrorMessage(error),
                type: "error"
            });
        } finally {
            setLoading(false);
        }
    };

    return { form, loading, statusMsg, handleChange, handleRegister };
};