"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, Save, ShieldCheck, User } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StatusMessage } from "@/components/ui/StatusMessage";
import { clientApi } from "@/lib/api-instance";
import { ACCOUNT_ROLE_LABELS } from "@/lib/permissions";
import { useAuthStore } from "@/stores/useAuthStore";
import type { IUserProfileRes } from "@/types/user.type";
import { FtisuAccountPanel } from '@/features/auth/components/FtisuAccountPanel';
import { LocalAccountPanel } from '@/features/auth/components/LocalAccountPanel';

export default function ProfilePage() {
    const { user, setUser } = useAuthStore();
    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: "success" | "error" | null; text: string }>({ type: null, text: "" });

    useEffect(() => {
        setFirstName(user?.first_name || "");
        setLastName(user?.last_name || "");
    }, [user]);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setLoading(true);
        setStatus({ type: null, text: "" });
        try {
            const response = await clientApi.patch<unknown, IUserProfileRes>("/users/profile", { firstName, lastName });
            if (response.data) setUser(response.data);
            setStatus({ type: "success", text: response.message || "Profile updated." });
        } catch (error) {
            setStatus({ type: "error", text: error instanceof Error ? error.message : "Unable to update profile" });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-dvh bg-canvas">
            <header className="border-b border-chrome-line bg-chrome">
                <div className="mx-auto flex h-20 max-w-5xl items-center justify-between px-5 sm:px-8">
                    <Link href="/" aria-label="LaTeX Studio home"><Logo size="lg" /></Link>
                    <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-brand">
                        <ArrowLeft className="size-4" aria-hidden /> Dashboard
                    </Link>
                </div>
            </header>

            <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
                <div className="mb-7">
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Account</p>
                    <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">Your profile</h1>
                </div>

                <div className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)]">
                    <form onSubmit={submit} className="rounded-xl border border-line-strong bg-surface p-5 shadow-sm sm:p-7">
                        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink"><User className="size-5 text-brand" /> Personal information</h2>
                        <div className="mt-6 grid gap-4 sm:grid-cols-2">
                            <Input label="First name" value={firstName} onChange={(event) => setFirstName(event.target.value)} required disabled={user?.authProvider === 'ftisu'} />
                            <Input label="Last name" value={lastName} onChange={(event) => setLastName(event.target.value)} required disabled={user?.authProvider === 'ftisu'} />
                        </div>
                        <Input wrapperClassName="mt-4" label="Email address" value={user?.email || ""} icon={Mail} disabled />
                        <p className="mt-2 text-xs text-ink-subtle">{user?.authProvider === 'ftisu'
                            ? 'Your name and email are managed in FTISU LMS and synced automatically when you use the app.'
                            : 'Email changes require verification and are managed by an administrator.'}</p>
                        <StatusMessage type={status.type} text={status.text} />
                        <Button type="submit" className="mt-5" loading={loading} disabled={user?.authProvider === 'ftisu'}><Save className="size-4" /> Save changes</Button>
                    </form>

                    <aside className="h-fit rounded-xl border border-line-strong bg-surface p-5 shadow-sm">
                        <div className="grid size-11 place-items-center rounded-full bg-brand-soft font-bold text-brand">{user?.first_name?.[0]}{user?.last_name?.[0]}</div>
                        <p className="mt-3 font-semibold text-ink">{user?.full_name || [user?.first_name, user?.last_name].filter(Boolean).join(" ")}</p>
                        <p className="mt-1 break-all text-sm text-ink-muted">{user?.email}</p>
                        <div className="mt-4 flex items-center gap-2 border-t border-line pt-4 text-sm text-ink-muted">
                            <ShieldCheck className="size-4 text-brand" /> {ACCOUNT_ROLE_LABELS[user?.role ?? "user"]}
                        </div>
                    </aside>
                </div>
                {user?.authProvider === 'ftisu' && <FtisuAccountPanel roles={user.ftisuRoles || []} />}
                {user && user.authProvider !== 'ftisu' && <LocalAccountPanel email={user.email} />}
            </main>
        </div>
    );
}
