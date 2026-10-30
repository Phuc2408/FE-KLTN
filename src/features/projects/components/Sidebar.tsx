"use client";

import Link from "next/link";
import { Archive, FolderOpen, GraduationCap, Trash2, Users } from "lucide-react";
import { Logo } from "@/components/Logo";
import { CreateProjectMenu } from "./CreateProjectMenu";
import { cn } from "@/lib/cn";
import type { ProjectView } from "../types/project.type";

const NAV_ITEMS = [
    { id: 'all', icon: FolderOpen, label: "Tất cả dự án" },
    { id: 'shared', icon: Users, label: "Được chia sẻ với bạn" },
    { id: 'archived', icon: Archive, label: "Dự án đã lưu trữ" },
    { id: 'trashed', icon: Trash2, label: "Thùng rác" },
] satisfies Array<{ id: ProjectView; icon: typeof FolderOpen; label: string }>;

export const Sidebar = ({
    activeView,
    onViewChange,
    onCreateProject,
    onImportZip,
    creating,
}: {
    activeView: ProjectView;
    onViewChange: (view: ProjectView) => void;
    onCreateProject: () => void;
    onImportZip: () => void;
    creating: boolean;
}) => (
    <aside className="fixed left-0 top-0 z-[var(--z-sidebar)] hidden h-dvh w-64 flex-col border-r border-chrome-line bg-chrome lg:flex">
        {/* Same lockup and 80px chrome band the lab site opens with. */}
        <div className="flex h-20 items-center border-b border-chrome-line px-5">
            <Link
                href="/"
                aria-label="Về trang chủ LaTeX Studio"
                title="Về trang chủ"
                className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-line"
            >
                <Logo subtitle="Dự án" />
            </Link>
        </div>

        <div className="px-4 py-6">
            <CreateProjectMenu onCreateBlank={onCreateProject} onImportZip={onImportZip} busy={creating} />
        </div>

        <nav className="flex-1 space-y-0.5 px-3">
            {NAV_ITEMS.map(({ id, icon: Icon, label }) => {
                const active = activeView === id;
                return (
                <button
                    type="button"
                    key={id}
                    onClick={() => onViewChange(id)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                        "flex w-full cursor-pointer items-center gap-3 rounded px-3 py-2.5 text-left text-[13.5px] transition-colors",
                        active
                            ? "bg-brand-soft font-bold text-brand-soft-ink"
                            : "font-medium text-chrome-ink hover:bg-canvas-accent hover:text-brand"
                    )}
                >
                    <Icon
                        className={cn("size-[18px]", active ? "text-brand" : "text-ink-subtle")}
                        aria-hidden
                    />
                    {label}
                </button>
                );
            })}

            <div className="my-3 border-t border-chrome-line" />
            <Link
                href="/conferences"
                className="flex w-full items-center gap-3 rounded px-3 py-2.5 text-left text-[13.5px] font-medium text-chrome-ink transition-colors hover:bg-canvas-accent hover:text-brand"
            >
                <GraduationCap className="size-[18px] text-ink-subtle" aria-hidden />
                Hội nghị
            </Link>
        </nav>
    </aside>
);
