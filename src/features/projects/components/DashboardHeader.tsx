"use client";

import Link from "next/link";
import { Archive, FolderOpen, GraduationCap, Trash2, Users } from "lucide-react";
import { Logo } from "@/components/Logo";
import { SearchInput } from "@/components/ui/SearchInput";
import { AccountMenu } from "@/features/auth/components/AccountMenu";
import { NotificationBell } from "@/features/conferences/components/NotificationBell";
import { IUser } from "@/types/base.type";
import { cn } from "@/lib/cn";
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

                    <AccountMenu user={user ?? undefined} onSignOut={onSignOut} />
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

            <SearchInput
                value={query}
                onChange={onQueryChange}
                placeholder={searchPlaceholder}
                label="Tìm kiếm dự án"
                className="max-w-2xl"
            />
        </header>
    );
};
