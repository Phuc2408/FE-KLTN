"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { StatusMessage } from "@/components/ui/StatusMessage";
import { GoogleLogo } from "@/components/icons";
import { authService } from "../services/auth.service";
import { clientApi } from "@/lib/api-instance";
import type { IUserProfileRes } from "@/types/user.type";

const getErrorMessage = (error: unknown) => {
    if (typeof error === "object" && error !== null && "message" in error) {
        return String((error as { message?: unknown }).message || "Login failed");
    }

    return "Login failed";
};

export default function LoginForm() {
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [status, setStatus] = useState<{ text: string; type: "success" | "error" | null }>({
        text: "",
        type: null,
    });

    const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        const formData = new FormData(e.currentTarget);
        const email = String(formData.get("email") || "");
        const password = String(formData.get("password") || "");
        const isRemember = formData.get("isRemember") === "on";

        setLoading(true);
        setStatus({ text: "", type: null });

        try {
            const result = await authService.login({ email, password });

            if (!result.success) {
                throw new Error(result.message || "Login failed");
            }

            const storage = isRemember ? localStorage : sessionStorage;
            storage.setItem("access_token", result.accessToken);
            storage.setItem("refresh_token", result.refreshToken);
            localStorage.setItem("isRemember", String(isRemember));

            setStatus({ text: "Signed in successfully. Redirecting…", type: "success" });

            const requestedPath = new URLSearchParams(window.location.search).get("next");
            let destination = requestedPath?.startsWith("/") && !requestedPath.startsWith("//")
                ? requestedPath
                : "/dashboard";

            if (!requestedPath) {
                try {
                    const profile = await clientApi.get<void, IUserProfileRes>("/users/profile");
                    if (profile.data?.role === "admin") {
                        destination = "/admin";
                    }
                } catch {
                    // The session is valid even if the optional role lookup fails.
                }
            }

            setTimeout(() => {
                window.location.href = destination;
            }, 800);
        } catch (err: unknown) {
            setStatus({ text: getErrorMessage(err), type: "error" });
            setLoading(false);
        }
    };

    return (
        <div className="rounded-xl border border-line-strong bg-surface p-6 shadow-sm sm:p-8">
            <div className="mb-7 border-b border-line pb-5">
                <h1 className="font-display font-bold tracking-tight text-2xl text-ink">Sign in</h1>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    Pick up where you left off in your lab projects.
                </p>
            </div>

            <form className="space-y-4" onSubmit={handleLogin}>
                <Input
                    label="Email address"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    icon={Mail}
                    placeholder="you@example.com"
                />

                <Input
                    label="Password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    icon={Lock}
                    placeholder="••••••••"
                    trailing={
                        <button
                            type="button"
                            onClick={() => setShowPassword((visible) => !visible)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                        >
                            {showPassword ? (
                                <EyeOff className="size-[18px]" aria-hidden />
                            ) : (
                                <Eye className="size-[18px]" aria-hidden />
                            )}
                        </button>
                    }
                />

                <div className="flex items-center justify-between pt-0.5">
                    <label className="flex cursor-pointer select-none items-center gap-2 text-[13px] text-ink-muted">
                        <input
                            name="isRemember"
                            type="checkbox"
                            className="size-4 cursor-pointer rounded border-line-strong accent-brand"
                        />
                        Remember me
                    </label>

                    <Link
                        href="/auth/forgot-password"
                        className="text-[13px] font-medium text-brand underline transition-opacity hover:opacity-80"
                    >
                        Forgot password?
                    </Link>
                </div>

                <StatusMessage type={status.type} text={status.text} />

                <Button type="submit" size="lg" fullWidth loading={loading}>
                    {loading ? "Signing in…" : "Sign in"}
                </Button>
            </form>

            <div className="my-6 flex items-center gap-3">
                <span className="h-px flex-1 bg-line" />
                <span className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                    or continue with
                </span>
                <span className="h-px flex-1 bg-line" />
            </div>

            <Button type="button" variant="secondary" size="lg" fullWidth>
                <GoogleLogo />
                Google
            </Button>

            <p className="mt-7 text-center text-sm text-ink-muted">
                Not a member yet?{" "}
                <Link
                    href="/auth/register"
                    className="font-semibold text-brand underline transition-opacity hover:opacity-80"
                >
                    Create an account
                </Link>
            </p>
        </div>
    );
}
