import { useState } from "react";
import { IRegisterRequest } from "../types/auth.type";
import { useRouter } from "next/navigation";
import { authService } from "../services/auth.service";
import { withNext } from "./useNextPath";
import { msg, useT } from "@/lib/i18n";

const getErrorMessage = (error: unknown) => {
    if (typeof error === "object" && error !== null && "message" in error) {
        return String((error as { message?: unknown }).message || msg("Registration failed"));
    }

    return msg("Registration failed");
};

/** `next` survives registration so an invite link still lands after signing in. */
export const useRegisterForm = (next: string | null = null) => {
    const { t } = useT();
    const [form, setForm] = useState({
        full_name: "",
        student_code: "",
        email_kind: "PERSONAL" as 'UIT' | 'PERSONAL',
        personal_email: "",
        password: "",
        confirm_password: "",
    });
    const [loading, setLoading] = useState(false);
    const [statusMsg, setStatusMsg] = useState<{ text: string; type: "success" | "error" | null }>({
        text: "", type: null
    });
    const router = useRouter();

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
    };

    const setEmailKind = (emailKind: 'UIT' | 'PERSONAL') => setForm(prev => ({ ...prev, email_kind: emailKind }));

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setStatusMsg({ text: "", type: null });

        try {
            if (form.password !== form.confirm_password) throw new Error(t("The passwords do not match."));
            const payload: Omit<IRegisterRequest, 'client_id'> = {
                full_name: form.full_name.trim(),
                student_code: form.student_code.trim(),
                email_kind: form.email_kind,
                ...(form.email_kind === 'PERSONAL' ? { personal_email: form.personal_email } : {}),
                password: form.password,
                confirm_password: form.confirm_password,
            };

            const res = await authService.register(payload);
            setStatusMsg({ text: res.data.message || t("Register successful!"), type: "success" });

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

    return { form, loading, statusMsg, handleChange, setEmailKind, handleRegister };
};
