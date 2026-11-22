"use client";

import Link from "next/link";
import { Archive, FolderOpen, GraduationCap, Trash2, Users } from "lucide-react";
import { Logo } from "@/components/Logo";
import { CreateProjectMenu } from "./CreateProjectMenu";
import { cn } from "@/lib/cn";
import type { ProjectView } from "../types/project.type";
import { msg, useT } from "@/lib/i18n";

const NAV_ITEMS = [
    { id: 'all', icon: FolderOpen, label: msg("All projects") },
    { id: 'shared', icon: Users, label: msg("Shared with you") },
    { id: 'archived', icon: Archive, label: msg("Archived projects") },
    { id: 'trashed', icon: Trash2, label: msg("Trash") },
] satisfies Array<{ id: ProjectView; icon: typeof FolderOpen; label: string }>;

/** Where a project view lives, for pages other than the dashboard. */
export const dashboardViewHref = (view: ProjectView) => (view === "all" ? "/dashboard" : `/dashboard?view=${view}`);

export const Sidebar = ({
    activeView,
    onViewChange,
    onCreateProject,
    onImportZip,
    creating,
    collapsed = false,
}: {
    /** The view the dashboard shows; other pages, such as the profile, leave it out. */
    activeView?: ProjectView;
    /** Switches the dashboard's view in place; without it each view is a link to the dashboard. */
    onViewChange?: (view: ProjectView) => void;
    onCreateProject: () => void;
    onImportZip: () => void;
    creating: boolean;
    /** Folded to an icon rail; each label stays for screen readers and as a tooltip. */
    collapsed?: boolean;
}) => {
    const { t } = useT();
    const itemClass = (active: boolean) => cn(
        "flex w-full cursor-pointer items-center gap-3 rounded py-2.5 text-left text-[13.5px] transition-colors",
        collapsed ? "justify-center px-0" : "px-3",
        active
            ? "bg-brand-soft font-bold text-brand-soft-ink"
            : "font-medium text-chrome-ink hover:bg-canvas-accent hover:text-brand"
    );

    return (
        <aside id="dashboard-sidebar" className={cn(
            "fixed left-0 top-0 z-[var(--z-sidebar)] hidden h-dvh flex-col border-r border-chrome-line bg-chrome transition-[width] duration-200 lg:flex",
            collapsed ? "w-20" : "w-64",
        )}>
            {/* As tall as the page header beside it, so the two bottom borders form one line. */}
            <div className={cn("flex h-16 shrink-0 items-center border-b border-chrome-line", collapsed ? "justify-center px-2" : "px-5")}>
                <Link
                    href="/"
                    aria-label={t("LaTeX Studio home")}
                    title={t("Home")}
                    className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-line"
                >
                    <Logo subtitle={t("Projects")} size={collapsed ? "sm" : "md"} markOnly={collapsed} />
                </Link>
            </div>

            <div className={cn("py-6", collapsed ? "px-3" : "px-4")}>
                <CreateProjectMenu onCreateBlank={onCreateProject} onImportZip={onImportZip} busy={creating} iconOnly={collapsed} />
            </div>

            <nav aria-label={t("Projects")} className={cn("flex-1 space-y-0.5", collapsed ? "px-2.5" : "px-3")}>
                {NAV_ITEMS.map(({ id, icon: Icon, label: labelKey }) => {
                    const label = t(labelKey);
                    const active = activeView === id;
                    const content = (
                        <>
                            <Icon
                                className={cn("size-[18px] shrink-0", active ? "text-brand" : "text-ink-subtle")}
                                aria-hidden
                            />
                            <span className={cn(collapsed && "sr-only")}>{label}</span>
                        </>
                    );
                    return onViewChange ? (
                        <button
                            type="button"
                            key={id}
                            onClick={() => onViewChange(id)}
                            aria-current={active ? "page" : undefined}
                            title={collapsed ? label : undefined}
                            className={itemClass(active)}
                        >
                            {content}
                        </button>
                    ) : (
                        <Link key={id} href={dashboardViewHref(id)} title={collapsed ? label : undefined} className={itemClass(false)}>
                            {content}
                        </Link>
                    );
                })}

                <div className="my-3 border-t border-chrome-line" />
                <Link
                    href="/conferences"
                    title={collapsed ? t("Conferences") : undefined}
                    className={itemClass(false)}
                >
                    <GraduationCap className="size-[18px] shrink-0 text-ink-subtle" aria-hidden />
                    <span className={cn(collapsed && "sr-only")}>{t("Conferences")}</span>
                </Link>
            </nav>
        </aside>
    );
};
