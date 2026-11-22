"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { GraduationCap, LayoutDashboard, Loader2, Menu, ShieldCheck } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { clientApi } from "@/lib/api-instance";
import { hasSession, loginUrlFor } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import { usePersistentFlag } from "@/lib/usePersistentFlag";
import { canAccessAdmin } from "@/lib/permissions";
import { useAuthStore } from "@/stores/useAuthStore";
import { AccountMenu } from "@/features/auth/components/AccountMenu";
import { NotificationBell } from "@/features/conferences/components/NotificationBell";
import type { IUser } from "@/types/base.type";
import type { IUserProfileRes } from "@/types/user.type";
import { useT } from "@/lib/i18n";

export function AdminShell({ children }: { children: React.ReactNode }) {
    const { t } = useT();
    const router = useRouter();
    const pathname = usePathname();
    const { setUser } = useAuthStore();
    const [user, setLocalUser] = useState<IUser | null>(null);
    const [checking, setChecking] = useState(true);
    const [denied, setDenied] = useState(false);
    // On wide screens the sidebar folds to an icon rail, remembered in this browser.
    const [collapsed, setCollapsed] = usePersistentFlag("admin-sidebar-collapsed", false);

    useEffect(() => {
        let active = true;
        const verify = async () => {
            if (!hasSession()) {
                router.replace(loginUrlFor(`${pathname}${window.location.search}`));
                return;
            }

            try {
                const profile = await clientApi.get<void, IUserProfileRes>("/users/profile");
                if (!active || !profile.data) return;
                setUser(profile.data);
                setLocalUser(profile.data);
                setDenied(!canAccessAdmin(profile.data.role));
            } catch {
                if (active) setDenied(true);
            } finally {
                if (active) setChecking(false);
            }
        };
        void verify();
        return () => { active = false; };
    }, [pathname, router, setUser]);

    if (checking) {
        return (
            <main className="flex min-h-dvh items-center justify-center bg-canvas">
                <div className="flex items-center gap-2 text-sm text-ink-muted">
                    <Loader2 className="size-5 animate-spin text-brand" aria-hidden />{t("Checking administrator access…")}</div>
            </main>
        );
    }

    if (denied || !user) {
        return (
            <main id="main-content" className="flex min-h-dvh items-center justify-center bg-canvas px-4">
                <div className="w-full max-w-md rounded-xl border border-line-strong bg-surface p-8 text-center shadow-card">
                    <span className="mx-auto grid size-12 place-items-center rounded-full bg-danger-soft text-danger-ink">
                        <ShieldCheck className="size-6" aria-hidden />
                    </span>
                    <h1 className="mt-4 text-xl font-bold text-ink">{t("Access denied")}</h1>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">{t("This area is for administrator accounts only.")}</p>
                    <Link href="/dashboard" className="mt-5 inline-flex h-10 items-center justify-center rounded bg-brand px-4 text-sm font-medium text-brand-ink hover:opacity-90">{t("Back to dashboard")}</Link>
                </div>
            </main>
        );
    }

    const navigation = [
        { href: "/admin", label: t("Account management"), icon: LayoutDashboard, active: pathname === "/admin" },
        { href: "/admin/conferences", label: t("Conference management"), icon: GraduationCap, active: pathname.startsWith("/admin/conferences") },
    ];
    const activePage = navigation.find((item) => item.active)?.label ?? t("Administration");
    /** In the folded rail only the icons show; the label stays for screen readers and as a tooltip. */
    const navLinks = (iconsOnly: boolean) => navigation.map(({ href, label, icon: Icon, active }) => (
        <Link key={href} href={href} aria-current={active ? "page" : undefined} title={iconsOnly ? label : undefined} className={cn(
            "flex items-center gap-3 rounded py-2.5 text-[13.5px] font-semibold transition-colors",
            iconsOnly ? "justify-center px-0" : "px-3",
            active ? "bg-brand-soft text-brand-soft-ink" : "text-chrome-ink hover:bg-canvas-accent hover:text-brand",
        )}>
            <Icon className="size-[18px] shrink-0" aria-hidden />
            <span className={cn(iconsOnly && "sr-only")}>{label}</span>
        </Link>
    ));
    return (
        <div className="min-h-dvh bg-canvas">
            <aside id="admin-sidebar" className={cn(
                "fixed inset-y-0 left-0 z-[var(--z-sidebar)] hidden overflow-hidden border-r border-chrome-line bg-chrome transition-[width] duration-200 lg:flex lg:flex-col",
                collapsed ? "w-20" : "w-64",
            )}>
                {/* As tall as the page header, so the two bottom borders form one line. */}
                <div className={cn("flex h-16 shrink-0 items-center border-b border-chrome-line", collapsed ? "justify-center px-2" : "px-5")}>
                    <Link href="/" aria-label={t("Home")} className="rounded focus-visible:ring-2 focus-visible:ring-brand-line">
                        <Logo subtitle={t("Admin")} size={collapsed ? "sm" : "md"} markOnly={collapsed} />
                    </Link>
                </div>
                <nav className={cn("flex-1 space-y-1 py-5", collapsed ? "px-2.5" : "px-3")} aria-label={t("Admin navigation")}>
                    {navLinks(collapsed)}
                </nav>
            </aside>

            {/* The page scrolls under the 4rem sticky header; --sticky-header lets anchors stop below it. */}
            <div className={cn("transition-[margin] duration-200 [--sticky-header:4rem]", collapsed ? "lg:ml-20" : "lg:ml-64")}>
                <header className="sticky top-0 z-[var(--z-header)] flex h-16 items-center justify-between border-b border-chrome-line bg-chrome px-5 sm:px-8">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setCollapsed((current) => !current)}
                            aria-controls="admin-sidebar"
                            aria-expanded={!collapsed}
                            aria-label={collapsed ? t("Expand the sidebar") : t("Collapse the sidebar")}
                            title={collapsed ? t("Expand the sidebar") : t("Collapse the sidebar")}
                            className="-ml-2 hidden size-9 cursor-pointer place-items-center rounded text-ink-muted transition-colors hover:bg-canvas-accent hover:text-brand lg:grid"
                        >
                            <Menu className="size-5" aria-hidden />
                        </button>
                        <ShieldCheck className="size-5 text-brand lg:hidden" aria-hidden />
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{t("Administration")}</p>
                            <p className="text-sm font-bold text-ink lg:hidden">{activePage}</p>
                        </div>
                    </div>
                    {/* The same bell and account menu as the dashboard and conference pages. */}
                    <div className="flex items-center gap-2">
                        <LanguageSwitcher />
                        <NotificationBell />
                        <AccountMenu user={user} />
                    </div>
                </header>

                <nav aria-label={t("Admin navigation")} className="flex flex-wrap gap-1 border-b border-chrome-line bg-chrome px-3 py-2 lg:hidden">
                    {navLinks(false)}
                </nav>

                <main id="main-content" tabIndex={-1} className="px-5 py-6 outline-none sm:px-8">
                    <div className="w-full">{children}</div>
                </main>
            </div>
        </div>
    );
}
