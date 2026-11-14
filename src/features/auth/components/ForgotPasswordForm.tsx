"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { authService } from "../services/auth.service";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StatusMessage } from "@/components/ui/StatusMessage";
import { ftisuService } from '../services/ftisu.service';

const errorMessage = (error: unknown) =>
    typeof error === "object" && error && "message" in error
        ? String((error as { message?: unknown }).message || "Unable to send reset link")
        : "Unable to send reset link";

export default function ForgotPasswordForm() {
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: "success" | "error" | null; text: string }>({ type: null, text: "" });
    const [resetUrl, setResetUrl] = useState("");
    const [provider, setProvider] = useState('local');

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setLoading(true);
        setStatus({ type: null, text: "" });
        try {
            const form = new FormData(event.currentTarget);
            if (provider === 'ftisu') {
                await ftisuService.forgotPassword(String(form.get('email') || ''));
                setStatus({ type: 'success', text: 'FTISU đã tiếp nhận yêu cầu. Kiểm tra email và làm theo hướng dẫn của FTISU.' });
                setResetUrl('');
                return;
            }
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
                <label className="block text-sm">Loại tài khoản
                    <select aria-label="Loại tài khoản" className="mt-2 block w-full rounded border border-line bg-surface p-2" value={provider} onChange={event => setProvider(event.target.value)}>
                        <option value="local">LaTeX Studio</option><option value="ftisu">FTISU LMS</option>
                    </select>
                </label>
                <Input label="Email address" name="email" type="email" autoComplete="email" required icon={Mail} />
                <StatusMessage type={status.type} text={status.text} />
                <Button type="submit" size="lg" fullWidth loading={loading}>Send reset link</Button>
            </form>
            {resetUrl && (
                <Link href={resetUrl} className="mt-4 block rounded-lg border border-warn-line bg-warn-soft p-3 text-center text-sm font-semibold text-warn-ink">
                    Open development reset link
                </Link>
            )}
            <Link href="/auth/login" scroll={false} className="mt-6 flex items-center justify-center gap-2 text-sm font-medium text-brand">
                <ArrowLeft className="size-4" aria-hidden /> Back to sign in
            </Link>
        </div>
    );
}
