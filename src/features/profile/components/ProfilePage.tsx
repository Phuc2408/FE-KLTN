"use client";

import { useEffect, useState } from "react";
import { Globe, Mail, Save, ShieldCheck, User } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StatusMessage } from "@/components/ui/StatusMessage";
import { clientApi } from "@/lib/api-instance";
import { getInitials } from "@/lib/format";
import { ACCOUNT_ROLE_LABELS } from "@/lib/permissions";
import { useAuthStore } from "@/stores/useAuthStore";
import type { IUserProfileRes } from "@/types/user.type";
import { FtisuAccountPanel } from '@/features/auth/components/FtisuAccountPanel';
import { LocalAccountPanel } from '@/features/auth/components/LocalAccountPanel';
import { PASSWORD_SECTION_ID, revealPasswordSection } from '@/features/auth/utils/passwordSection';
import { useT } from '@/lib/i18n';

/** The page itself; the sidebar and header around it come from ProfileShell. */
export default function ProfilePage() {
    const { t } = useT();
    const { user, setUser } = useAuthStore();
    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: "success" | "error" | null; text: string }>({ type: null, text: "" });
    const managedByFtisu = user?.authProvider === 'ftisu';
    const fullName = user?.full_name || [user?.first_name, user?.last_name].filter(Boolean).join(" ");

    useEffect(() => {
        setFirstName(user?.first_name || "");
        setLastName(user?.last_name || "");
    }, [user]);

    // Arriving from "Change password" in the account menu opens the password card, ready to type.
    useEffect(() => {
        if (window.location.hash === `#${PASSWORD_SECTION_ID}`) revealPasswordSection();
    }, []);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setLoading(true);
        setStatus({ type: null, text: "" });
        try {
            const response = await clientApi.patch<unknown, IUserProfileRes>("/users/profile", { firstName, lastName });
            if (response.data) setUser(response.data);
            setStatus({ type: "success", text: response.message || t("Profile updated.") });
        } catch (error) {
            setStatus({ type: "error", text: error instanceof Error ? error.message : t("Unable to update profile") });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-5xl">
            {/* Titled like the dashboard and administration pages, without an eyebrow line above. */}
            <div className="mb-5">
                <h1 className="font-display text-[22px] font-bold tracking-tight text-ink">{t("Your profile")}</h1>
                <p className="mt-1 text-sm text-ink-muted">{t("Your name and email, and how you sign in.")}</p>
            </div>

            {/* The cards share one column, so the password card is as wide as the details above it. */}
            <div className="grid items-start gap-6 md:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)]">
                <div className="space-y-6">
                    <form onSubmit={submit} className="rounded-xl border border-line-strong bg-surface p-5 shadow-sm sm:p-7">
                        <h2 className="flex items-center gap-2 text-lg font-semibold text-ink"><User className="size-5 text-brand" aria-hidden />{" "}{t("Personal information")}</h2>
                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            <Input label={t("First name")} value={firstName} onChange={(event) => setFirstName(event.target.value)} required disabled={managedByFtisu} />
                            <Input label={t("Last name")} value={lastName} onChange={(event) => setLastName(event.target.value)} required disabled={managedByFtisu} />
                        </div>
                        <Input wrapperClassName="mt-4" label={t("Email address")} value={user?.email || ""} icon={Mail} disabled />
                        <p className="mt-2 text-xs text-ink-subtle">{managedByFtisu
                            ? t("Your name and email are managed in FTISU LMS and synced automatically when you use the app.")
                            : t("Email changes require verification and are managed by an administrator.")}</p>
                        <StatusMessage type={status.type} text={status.text} />
                        <Button type="submit" className="mt-5" loading={loading} disabled={managedByFtisu}><Save className="size-4" aria-hidden />{" "}{t("Save changes")}</Button>
                    </form>

                    {managedByFtisu && <FtisuAccountPanel roles={user.ftisuRoles || []} />}
                    {user && !managedByFtisu && <LocalAccountPanel email={user.email} />}
                </div>

                {/* On phones the account card comes first, above the forms. */}
                <div className="order-first space-y-6 md:order-none">
                <aside className="h-fit rounded-xl border border-line-strong bg-surface p-5 shadow-sm">
                    {/* The same initials avatar as the account menu in the header. */}
                    <div className="grid size-11 place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand-soft-ink">
                        {getInitials(user?.first_name, user?.last_name)}
                    </div>
                    <p className="mt-3 font-semibold text-ink">{fullName}</p>
                    <p className="mt-1 break-all text-sm text-ink-muted">{user?.email}</p>
                    <div className="mt-4 flex items-center gap-2 border-t border-line pt-4 text-sm text-ink-muted">
                        <ShieldCheck className="size-4 text-brand" aria-hidden /> {t(ACCOUNT_ROLE_LABELS[user?.role ?? "user"])}
                    </div>
                </aside>

                {/* The same switch as in the account menu, where people look for settings. */}
                <section aria-labelledby="language-title" className="rounded-xl border border-line-strong bg-surface p-5 shadow-sm">
                    <h2 id="language-title" className="flex items-center gap-2 font-semibold text-ink"><Globe className="size-4 text-brand" aria-hidden /> {t("Language")}</h2>
                    <p className="mt-1 text-[13px] text-ink-muted">{t("The language of menus, buttons and messages. Your papers are not changed.")}</p>
                    <LanguageSwitcher variant="full" className="mt-4" />
                </section>
                </div>
            </div>
        </div>
    );
}
