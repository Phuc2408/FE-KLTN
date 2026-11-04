"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Archive, FolderOpen, GraduationCap, KeyRound, LogOut, Search, ShieldCheck, Trash2, User as UserIcon, Users } from "lucide-react";
import { Logo } from "@/components/Logo";
import { NotificationBell } from "@/features/conferences/components/NotificationBell";
import { IUser } from "@/types/base.type";
import { getInitials } from "@/lib/format";
import { cn } from "@/lib/cn";
import { ACCOUNT_ROLE_LABELS } from "@/lib/permissions";
import type { ProjectView } from "../types/project.type";
import { CreateProjectMenu } from "./CreateProjectMenu";

const MOBILE_VIEWS = [
    { id: "all", label: "Tất cả", icon: FolderOpen },
    { id: "shared", label: "Được chia sẻ", icon: Users },
    { id: "archived", label: "Đã lưu trữ", icon: Archive },
    { id: "trashed", label: "Thùng rác", icon: Trash2 },
] satisfies Array<{ id: ProjectView; label: string; icon: typeof FolderOpen }>;

interface DashboardHeaderProps {
    user: IUser | null;
    query: string;
    onQueryChange: (value: string) => void;
    onSignOut: () => void;
    /** Below lg the sidebar is hidden, so the header carries this action. */
    onCreateProject: () => void;
    onImportZip: () => void;
    creating: boolean;
    title?: string;
    searchPlaceholder?: string;
    activeView: ProjectView;
    onViewChange: (view: ProjectView) => void;
}

export const DashboardHeader = ({
    user,
    query,
    onQueryChange,
    onSignOut,
    onCreateProject,
    onImportZip,
    creating,
    title = "Tất cả dự án",
    searchPlaceholder = "Tìm kiếm trong tất cả dự án…",
    activeView,
    onViewChange,
}: DashboardHeaderProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const handlePointerDown = (event: MouseEvent) => {
            if (!menuRef.current?.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setIsOpen(false);
            }
        };

        document.addEventListener("mousedown", handlePointerDown);
        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("mousedown", handlePointerDown);
            document.removeEventListener("keydown", handleEscape);
        };
    }, [isOpen]);

    const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ");

    return (
        <header className="flex flex-col gap-5 py-5">
            <div className="flex h-11 items-center justify-between gap-4">
                <div className="lg:hidden">
                    <Link
                        href="/"
                        aria-label="Về trang chủ LaTeX Studio"
                        title="Về trang chủ"
                        className="block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-line"
                    >
                        <Logo size="sm" />
                    </Link>
                </div>

                <div className="hidden lg:block">
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">FTISU Research Lab · LaTeX Studio</p>
                    <h1 className="font-display font-bold tracking-tight mt-1 text-[22px] text-ink">{title}</h1>
                </div>

                <div className="flex items-center gap-2">
                    <div className="lg:hidden">
                        <CreateProjectMenu compact onCreateBlank={onCreateProject} onImportZip={onImportZip} busy={creating} />
                    </div>

                    <NotificationBell />

                    <div className="relative" ref={menuRef}>
                        <button
                            type="button"
                            onClick={() => setIsOpen((open) => !open)}
                            aria-haspopup="menu"
                            aria-expanded={isOpen}
                            className="flex cursor-pointer items-center gap-2 rounded-full p-1 pr-2 transition-colors hover:bg-canvas-accent"
                        >
                            <span className="grid size-9 place-items-center rounded-full bg-brand-soft text-[13px] font-semibold text-brand-soft-ink">
                                {getInitials(user?.first_name, user?.last_name)}
                            </span>
                            <span className="hidden max-w-44 text-left leading-tight sm:block">
                                <span className="block truncate text-[13px] font-medium text-ink">
                                    {fullName || "Tài khoản"}
                                </span>
                                {user && (
                                    <span className="block truncate text-[11px] text-ink-muted">
                                        {ACCOUNT_ROLE_LABELS[user.role]}
                                    </span>
                                )}
                            </span>
                        </button>

                        {isOpen && (
                            <div
                                role="menu"
                                className="absolute right-0 top-full z-[var(--z-dropdown)] mt-2 w-60 animate-fade-in overflow-hidden rounded-xl border border-line-strong bg-surface-raised shadow-pop"
                            >
                                <div className="border-b border-line px-4 py-3">
                                    <p className="truncate text-sm font-semibold text-ink">
                                        {fullName || "Đã đăng nhập"}
                                    </p>
                                    <p className="truncate text-xs text-ink-muted">
                                        {user?.email || "—"}
                                    </p>
                                </div>

                                <div className="p-1.5">
                                    {user?.role === "admin" && (
                                        <Link
                                            href="/admin"
                                            role="menuitem"
                                            className="flex w-full cursor-pointer items-center gap-2.5 rounded px-3 py-2 text-[13px] font-medium text-ink-muted transition-colors hover:bg-canvas-accent hover:text-brand"
                                        >
                                            <ShieldCheck className="size-4" aria-hidden />
                                            Trang quản trị
                                        </Link>
                                    )}
                                    <Link
                                        href="/profile"
                                        role="menuitem"
                                        className="flex w-full cursor-pointer items-center gap-2.5 rounded px-3 py-2 text-[13px] font-medium text-ink-muted transition-colors hover:bg-canvas-accent hover:text-brand"
                                    >
                                        <UserIcon className="size-4" aria-hidden />
                                        Hồ sơ cá nhân
                                    </Link>
                                    <Link
                                        href="/auth/forgot-password"
                                        role="menuitem"
                                        className="flex w-full cursor-pointer items-center gap-2.5 rounded px-3 py-2 text-[13px] font-medium text-ink-muted transition-colors hover:bg-canvas-accent hover:text-brand"
                                    >
                                        <KeyRound className="size-4" aria-hidden />
                                        Đổi mật khẩu
                                    </Link>
                                </div>

                                <div className="border-t border-line p-1.5">
                                    <button
                                        type="button"
                                        role="menuitem"
                                        onClick={onSignOut}
                                        className="flex w-full cursor-pointer items-center gap-2.5 rounded px-3 py-2 text-[13px] font-medium text-danger-ink transition-colors hover:bg-danger-soft"
                                    >
                                        <LogOut className="size-4" aria-hidden />
                                        Đăng xuất
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <nav aria-label="Danh mục dự án" className="-mx-1 overflow-x-auto px-1 lg:hidden">
                <div className="flex min-w-max gap-2">
                    {MOBILE_VIEWS.map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => onViewChange(id)}
                            aria-current={activeView === id ? "page" : undefined}
                            className={cn(
                                "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors",
                                activeView === id
                                    ? "border-brand bg-brand text-brand-ink"
                                    : "border-line-strong bg-surface text-ink-muted hover:border-brand hover:text-brand"
                            )}
                        >
                            <Icon className="size-4" aria-hidden /> {label}
                        </button>
                    ))}
                    <Link
                        href="/conferences"
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-ink-muted transition-colors hover:border-brand hover:text-brand"
                    >
                        <GraduationCap className="size-4" aria-hidden /> Hội nghị
                    </Link>
                </div>
            </nav>

            <div className="relative w-full max-w-2xl">
                <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-subtle"
                    aria-hidden
                />
                <input
                    type="search"
                    value={query}
                    onChange={(event) => onQueryChange(event.target.value)}
                    placeholder={searchPlaceholder}
                    aria-label="Tìm kiếm dự án"
                    className="h-11 w-full rounded-lg border border-line-strong bg-surface pl-11 pr-4 text-sm text-ink transition-all placeholder:text-ink-subtle hover:border-ink-subtle focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-line"
                />
            </div>
        </header>
    );
};
