import { useState } from "react";
import { IRegisterRequest } from "../types/auth.type";
import { useRouter } from "next/navigation";
import { authService } from "../services/authService";

export const useRegisterForm = () => {
    const [form, setForm] = useState<IRegisterRequest>({
        first_name: "",
        last_name: "",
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
            const res = await authService.register(form);
            setStatusMsg({ text: res.message || "Register successful!", type: "success" });

            setTimeout(() => router.push("/auth/login"), 1500);
        } catch (error: any) {
            setStatusMsg({
                text: error?.message || "Registration failed",
                type: "error"
            });
        } finally {
            setLoading(false);
        }
    };

    return { form, loading, statusMsg, handleChange, handleRegister };
};