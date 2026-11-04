"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Lock } from "lucide-react";
import { authService } from "../services/auth.service";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StatusMessage } from "@/components/ui/StatusMessage";

export default function ResetPasswordForm({ token }: { token: string }) {
    const [loading, setLoading] = useState(false);
    const [show, setShow] = useState(false);
    const [status, setStatus] = useState<{ type: "success" | "error" | null; text: string }>({ type: null, text: "" });

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const password = String(form.get("password") || "");
        const confirmPassword = String(form.get("confirmPassword") || "");
        if (password.length < 8 || password !== confirmPassword) {
            setStatus({ type: "error", text: password.length < 8 ? "Password must be at least 8 characters." : "Passwords do not match." });
            return;
        }
        setLoading(true);
        try {
            const response = await authService.resetPassword({ token, password });
            setStatus({ type: "success", text: response.message });
        } catch (error) {
            setStatus({ type: "error", text: error instanceof Error ? error.message : "Unable to reset password" });
        } finally {
            setLoading(false);
        }
    };

    const toggle = (
        <button type="button" onClick={() => setShow((value) => !value)} aria-label={show ? "Hide password" : "Show password"} className="grid size-8 place-items-center text-ink-subtle">
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
    );

    return (
        <div className="rounded-xl border border-line-strong bg-surface p-6 shadow-sm sm:p-8">
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink">Choose a new password</h1>
            <p className="mt-2 text-sm text-ink-muted">Use at least 8 characters and do not reuse an old password.</p>
            <form className="mt-7 space-y-4" onSubmit={submit}>
                <Input label="New password" name="password" type={show ? "text" : "password"} minLength={8} required icon={Lock} trailing={toggle} />
                <Input label="Confirm password" name="confirmPassword" type={show ? "text" : "password"} minLength={8} required icon={Lock} />
                <StatusMessage type={status.type} text={status.text} />
                <Button type="submit" size="lg" fullWidth loading={loading}>Update password</Button>
            </form>
            {status.type === "success" && <Link href="/auth/login" scroll={false} className="mt-5 block text-center text-sm font-semibold text-brand">Continue to sign in</Link>}
        </div>
    );
}
