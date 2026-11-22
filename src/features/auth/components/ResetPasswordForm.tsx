"use client";

import { useState } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { authService } from "../services/auth.service";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PasswordToggle } from "@/components/ui/PasswordToggle";
import { StatusMessage } from "@/components/ui/StatusMessage";
import { useT } from "@/lib/i18n";

export default function ResetPasswordForm({ token }: { token: string }) {
    const { t } = useT();
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [status, setStatus] = useState<{ type: "success" | "error" | null; text: string }>({ type: null, text: "" });

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const password = String(form.get("password") || "");
        const confirmPassword = String(form.get("confirmPassword") || "");
        if (password.length < 8 || password !== confirmPassword) {
            setStatus({ type: "error", text: password.length < 8 ? t("Password must be at least 8 characters.") : t("Passwords do not match.") });
            return;
        }
        setLoading(true);
        try {
            const response = await authService.resetPassword({ token, new_password: password, confirm_password: confirmPassword });
            setStatus({ type: "success", text: response.data.message });
        } catch (error) {
            setStatus({ type: "error", text: error instanceof Error ? error.message : t("Unable to reset password") });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="rounded-xl border border-line-strong bg-surface p-6 shadow-sm sm:p-8">
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("Choose a new password")}</h1>
            <p className="mt-2 text-sm text-ink-muted">{t("Use at least 8 characters and do not reuse an old password.")}</p>
            <form className="mt-7 space-y-4" onSubmit={submit}>
                <Input label={t("New password")} name="password" type={showPassword ? "text" : "password"} minLength={8} required icon={Lock} trailing={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((value) => !value)} />} />
                <Input label={t("Confirm password")} name="confirmPassword" type={showConfirm ? "text" : "password"} minLength={8} required icon={Lock} trailing={<PasswordToggle fieldName={t("confirm password")} visible={showConfirm} onToggle={() => setShowConfirm((value) => !value)} />} />
                <StatusMessage type={status.type} text={status.text} />
                <Button type="submit" size="lg" fullWidth loading={loading}>{t("Update password")}</Button>
            </form>
            {status.type === "success" && <Link href="/auth/login" scroll={false} className="mt-5 block text-center text-sm font-semibold text-brand">{t("Continue to sign in")}</Link>}
        </div>
    );
}
