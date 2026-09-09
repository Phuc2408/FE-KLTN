"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { authService } from "../services/auth.service";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StatusMessage } from "@/components/ui/StatusMessage";
import { MOCK_MODE } from "@/lib/capabilities";

const errorMessage = (error: unknown) =>
    typeof error === "object" && error && "message" in error
        ? String((error as { message?: unknown }).message || "Unable to send reset link")
        : "Unable to send reset link";

export default function ForgotPasswordForm() {
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: "success" | "error" | null; text: string }>({ type: null, text: "" });
    const [resetUrl, setResetUrl] = useState("");

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setLoading(true);
        setStatus({ type: null, text: "" });
        try {
            const form = new FormData(event.currentTarget);
            const response = await authService.forgotPassword({ email: String(form.get("email") || "") });
            setStatus({ type: "success", text: response.message });
            setResetUrl(response.resetUrl || "");
        } catch (error) {
            setStatus({ type: "error", text: errorMessage(error) });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="rounded-xl border border-line-strong bg-surface p-6 shadow-sm sm:p-8">
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink">Reset your password</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Enter your account email. We will send a one-time reset link if the account exists.
            </p>
            <form className="mt-7 space-y-4" onSubmit={submit}>
                <Input label="Email address" name="email" type="email" autoComplete="email" required icon={Mail} />
                <StatusMessage type={status.type} text={status.text} />
                <Button type="submit" size="lg" fullWidth loading={loading}>Send reset link</Button>
            </form>
            {MOCK_MODE && resetUrl && (
                <Link href={resetUrl} className="mt-4 block rounded-lg border border-warn-line bg-warn-soft p-3 text-center text-sm font-semibold text-warn-ink">
                    Open mock reset link
                </Link>
            )}
            <Link href="/auth/login" className="mt-6 flex items-center justify-center gap-2 text-sm font-medium text-brand">
                <ArrowLeft className="size-4" aria-hidden /> Back to sign in
            </Link>
        </div>
    );
}
