"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, LayoutDashboard, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/Logo";
import { clientApi } from "@/lib/api-instance";
import { getInitials } from "@/lib/format";
import { getRefreshToken, hasSession } from "@/lib/auth/session";
import { canAccessAdmin } from "@/lib/permissions";
import { useAuthStore } from "@/stores/useAuthStore";
import { authService } from "@/features/auth/services/auth.service";
import type { IUser } from "@/types/base.type";
import type { IUserProfileRes } from "@/types/user.type";

export function AdminShell({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const { setLogout, setUser } = useAuthStore();
    const [user, setLocalUser] = useState<IUser | null>(null);
    const [checking, setChecking] = useState(true);
    const [denied, setDenied] = useState(false);

    useEffect(() => {
        let active = true;
        const verify = async () => {
            if (!hasSession()) {
                router.replace(`/auth/login?next=${encodeURIComponent("/admin")}`);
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
    }, [router, setUser]);

    if (checking) {
        return (
            <main className="flex min-h-dvh items-center justify-center bg-canvas">
                <div className="flex items-center gap-2 text-sm text-ink-muted">
                    <Loader2 className="size-5 animate-spin text-brand" aria-hidden />
                    Đang xác minh quyền quản trị…
                </div>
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
                    <h1 className="mt-4 text-xl font-bold text-ink">Không có quyền truy cập</h1>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                        Khu vực này chỉ dành cho tài khoản có role admin.
                    </p>
                    <Link href="/dashboard" className="mt-5 inline-flex h-10 items-center justify-center rounded bg-brand px-4 text-sm font-medium text-brand-ink hover:opacity-90">
                        Về dashboard
                    </Link>
                </div>
            </main>
        );
    }

    const name = [user.first_name, user.last_name].filter(Boolean).join(" ");
    const signOut = async () => {
        const refreshToken = getRefreshToken();
        try {
            if (refreshToken) await authService.logout(refreshToken);
        } catch (error) {
            console.error("Logout request failed:", error);
        } finally {
            setLogout();
            router.push("/auth/login");
        }
    };

    return (
        <div className="min-h-dvh bg-canvas">
            <aside className="fixed inset-y-0 left-0 z-[var(--z-sidebar)] hidden w-64 border-r border-chrome-line bg-chrome lg:flex lg:flex-col">
                <div className="flex h-20 items-center border-b border-chrome-line px-5">
                    <Link href="/" aria-label="Về trang chủ" className="rounded focus-visible:ring-2 focus-visible:ring-brand-line">
                        <Logo subtitle="Admin" />
                    </Link>
                </div>
                <nav className="flex-1 px-3 py-5" aria-label="Admin navigation">
                    <Link href="/admin" aria-current="page" className="flex items-center gap-3 rounded bg-brand-soft px-3 py-2.5 text-[13.5px] font-bold text-brand-soft-ink">
                        <LayoutDashboard className="size-[18px] text-brand" aria-hidden />
                        Account management
                    </Link>
                </nav>
                <div className="border-t border-chrome-line p-4">
                    <Link href="/dashboard" className="flex items-center gap-2 rounded px-3 py-2 text-[13px] font-medium text-chrome-ink transition-colors hover:bg-canvas-accent hover:text-brand">
                        <ArrowLeft className="size-4" aria-hidden />
                        User dashboard
                    </Link>
                </div>
            </aside>

            <div className="lg:ml-64">
                <header className="sticky top-0 z-[var(--z-header)] flex h-16 items-center justify-between border-b border-chrome-line bg-chrome px-5 sm:px-8">
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="size-5 text-brand lg:hidden" aria-hidden />
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Administration</p>
                            <p className="text-sm font-bold text-ink lg:hidden">Accounts</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="hidden text-right sm:block">
                            <p className="text-[13px] font-semibold text-ink">{name}</p>
                            <p className="text-[11px] text-ink-muted">{user.email}</p>
                        </div>
                        <span className="grid size-9 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-soft-ink">
                            {getInitials(user.first_name, user.last_name)}
                        </span>
                        <button type="button" onClick={() => void signOut()} title="Đăng xuất" aria-label="Đăng xuất" className="grid size-9 cursor-pointer place-items-center rounded text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger-ink">
                            <LogOut className="size-[18px]" aria-hidden />
                        </button>
                    </div>
                </header>

                <main id="main-content" tabIndex={-1} className="px-5 py-6 outline-none sm:px-8">
                    <div className="w-full">{children}</div>
                </main>
            </div>
        </div>
    );
}
