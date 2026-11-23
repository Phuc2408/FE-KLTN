"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { authService } from "../services/auth.service";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StatusMessage } from "@/components/ui/StatusMessage";
import { ftisuService } from '../services/ftisu.service';
import { useAuthConfiguration } from '../hooks/useAuthConfiguration';
import { msg, useT } from '@/lib/i18n';

const errorMessage = (error: unknown) =>
    typeof error === "object" && error && "message" in error
        ? String((error as { message?: unknown }).message || msg("Unable to send reset link"))
        : msg("Unable to send reset link");

export default function ForgotPasswordForm() {
    const { t } = useT();
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: "success" | "error" | null; text: string }>({ type: null, text: "" });
    const { configuration, error: configurationError } = useAuthConfiguration();
    const provider = configuration?.provider ?? 'local';

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setLoading(true);
        setStatus({ type: null, text: "" });
        try {
            const form = new FormData(event.currentTarget);
            if (provider === 'ftisu') {
                await ftisuService.forgotPassword(String(form.get('email') || ''));
                setStatus({ type: 'success', text: t("FTISU received the request. Check your email and follow FTISU’s instructions.") });
                return;
            }
            const response = await authService.forgotPassword({ email: String(form.get("email") || "") });
            setStatus({ type: "success", text: response.message });
        } catch (error) {
            setStatus({ type: "error", text: errorMessage(error) });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="rounded-xl border border-line-strong bg-surface p-6 shadow-sm sm:p-8">
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("Reset your password")}</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{t("Enter your account email. We will send a one-time reset link if the account exists.")}</p>
            <form className="mt-7 space-y-4" onSubmit={submit}>
                <Input label={t("Email address")} name="email" type="email" autoComplete="email" required icon={Mail} />
                <StatusMessage type={status.type} text={status.text} />
                {configurationError && <StatusMessage type="error" text={configurationError} />}
                <Button type="submit" size="lg" fullWidth loading={loading} disabled={!configuration}>{t("Send reset link")}</Button>
            </form>
            <Link href="/auth/login" scroll={false} className="mt-6 flex items-center justify-center gap-2 text-sm font-medium text-brand">
                <ArrowLeft className="size-4" aria-hidden />{" "}{t("Back to sign in")}</Link>
        </div>
    );
}
