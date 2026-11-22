"use client";

import { useState } from "react";
import Link from "next/link";
import { Lock, Mail, User } from "lucide-react";
import { useRegisterForm } from "../hooks/useRegisterForm";
import { useNextPath, withNext } from "../hooks/useNextPath";
import { Input } from "@/components/ui/Input";
import { Select, type SelectOption } from "@/components/ui/Select";
import { PasswordToggle } from "@/components/ui/PasswordToggle";
import { Button } from "@/components/ui/Button";
import { StatusMessage } from "@/components/ui/StatusMessage";
import { FtisuSignIn } from './FtisuSignIn';
import { useAuthConfiguration } from '../hooks/useAuthConfiguration';
import { msg, useT } from '@/lib/i18n';

const EMAIL_KINDS: SelectOption<'UIT' | 'PERSONAL'>[] = [
    { value: 'PERSONAL', label: msg("Personal email") },
    { value: 'UIT', label: msg("UIT email from the student ID") },
];

export default function RegisterForm() {
    const { t } = useT();
    const next = useNextPath();
    const { configuration, error: configurationError } = useAuthConfiguration();
    const { form, loading, statusMsg, handleChange, setEmailKind, handleRegister } = useRegisterForm(next);
    const [showPassword, setShowPassword] = useState(false);

    return (
        <div className="rounded-xl border border-line-strong bg-surface p-6 shadow-sm sm:p-8">
            <div className="mb-7 border-b border-line pb-5">
                <h1 className="font-display font-bold tracking-tight text-2xl text-ink">{t("Create an account")}</h1>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{t("Start your first document in under a minute.")}</p>
            </div>

            <FtisuSignIn />
            {configurationError && <StatusMessage type="error" text={configurationError} />}
            {!configuration && !configurationError && <p className="text-sm text-ink-muted">{t("Loading the sign-up options…")}</p>}
            {configuration?.provider === 'local' && <form className="space-y-4" onSubmit={handleRegister}>
                <Input label={t("Student ID")} name="student_code" required value={form.student_code} onChange={handleChange} />
                <Input label={t("Full name")} name="full_name" autoComplete="name" required icon={User} value={form.full_name} onChange={handleChange} />
                <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-semibold text-ink-muted" aria-hidden>{t("Email type")}</span>
                    <Select
                        name="email_kind"
                        value={form.email_kind}
                        onChange={setEmailKind}
                        options={(configuration.uit_email_enabled ? EMAIL_KINDS : EMAIL_KINDS.filter((kind) => kind.value === 'PERSONAL')).map((option) => ({ ...option, label: t(option.label) }))}
                        label={t("Email type")}
                        size="xl"
                    />
                </div>

                {form.email_kind === 'PERSONAL' && <Input
                    label={t("Email address")}
                    name="personal_email"
                    type="email"
                    autoComplete="email"
                    required
                    icon={Mail}
                    value={form.personal_email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                />}

                <Input
                    label={t("Password")}
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    icon={Lock}
                    value={form.password}
                    onChange={handleChange}
                    placeholder={t("At least 8 characters")}
                    trailing={
                        <PasswordToggle
                            visible={showPassword}
                            onToggle={() => setShowPassword((visible) => !visible)}
                        />
                    }
                />

                <Input label={t("Confirm password")} name="confirm_password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} required icon={Lock} value={form.confirm_password} onChange={handleChange} />

                <StatusMessage type={statusMsg.type} text={statusMsg.text} />

                <Button type="submit" size="lg" fullWidth loading={loading}>
                    {loading ? t("Creating account…") : t("Create account")}
                </Button>

                <p className="text-center text-xs leading-relaxed text-ink-subtle">{t("By creating an account you agree to our Terms of Service and Privacy Policy.")}</p>
            </form>}

            <p className="mt-7 text-center text-sm text-ink-muted">{t("Already have an account?")}{" "}
                <Link
                    href={withNext("/auth/login", next)}
                    scroll={false}
                    className="font-semibold text-brand underline transition-opacity hover:opacity-80"
                >{t("Sign in")}</Link>
            </p>
        </div>
    );
}
