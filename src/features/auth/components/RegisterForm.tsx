"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { useRegisterForm } from "../hooks/useRegisterForm";
import { useNextPath, withNext } from "../hooks/useNextPath";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { StatusMessage } from "@/components/ui/StatusMessage";
import { FtisuSignIn } from './FtisuSignIn';

export default function RegisterForm() {
    const next = useNextPath();
    const { form, loading, statusMsg, handleChange, handleRegister } = useRegisterForm(next);
    const [showPassword, setShowPassword] = useState(false);

    return (
        <div className="rounded-xl border border-line-strong bg-surface p-6 shadow-sm sm:p-8">
            <div className="mb-7 border-b border-line pb-5">
                <h1 className="font-display font-bold tracking-tight text-2xl text-ink">Create an account</h1>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    Start your first document in under a minute.
                </p>
            </div>

            <FtisuSignIn />
            <form className="space-y-4" onSubmit={handleRegister}>
                <div className="flex gap-3">
                    <Input
                        label="First name"
                        name="firstName"
                        autoComplete="given-name"
                        required
                        icon={User}
                        value={form.firstName}
                        onChange={handleChange}
                        placeholder="John"
                    />
                    <Input
                        label="Last name"
                        name="lastName"
                        autoComplete="family-name"
                        required
                        value={form.lastName}
                        onChange={handleChange}
                        placeholder="Doe"
                    />
                </div>

                <Input
                    label="Email address"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    icon={Mail}
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                />

                <Input
                    label="Password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    icon={Lock}
                    value={form.password}
                    onChange={handleChange}
                    placeholder="At least 8 characters"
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

                <StatusMessage type={statusMsg.type} text={statusMsg.text} />

                <Button type="submit" size="lg" fullWidth loading={loading}>
                    {loading ? "Creating account…" : "Create account"}
                </Button>

                <p className="text-center text-xs leading-relaxed text-ink-subtle">
                    By creating an account you agree to our Terms of Service and Privacy Policy.
                </p>
            </form>

            <p className="mt-7 text-center text-sm text-ink-muted">
                Already have an account?{" "}
                <Link
                    href={withNext("/auth/login", next)}
                    className="font-semibold text-brand underline transition-opacity hover:opacity-80"
                >
                    Sign in
                </Link>
            </p>
        </div>
    );
}
