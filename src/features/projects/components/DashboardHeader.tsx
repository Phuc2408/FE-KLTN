"use client";

import Link from "next/link";
import { Archive, FolderOpen, GraduationCap, Menu, Trash2, Users } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { SearchInput } from "@/components/ui/SearchInput";
import { AccountMenu } from "@/features/auth/components/AccountMenu";
import { NotificationBell } from "@/features/conferences/components/NotificationBell";
import { IUser } from "@/types/base.type";
import { cn } from "@/lib/cn";
import type { ProjectView } from "../types/project.type";
import { CreateProjectMenu } from "./CreateProjectMenu";
import { dashboardViewHref } from "./Sidebar";
import { msg, useT } from "@/lib/i18n";

const MOBILE_VIEWS = [
    { id: "all", label: msg("All"), icon: FolderOpen },
    { id: "shared", label: msg("Shared"), icon: Users },
    { id: "archived", label: msg("Archived"), icon: Archive },
    { id: "trashed", label: msg("Trash"), icon: Trash2 },
] satisfies Array<{ id: ProjectView; label: string; icon: typeof FolderOpen }>;

interface DashboardHeaderProps {
    user: IUser | null;
    /** Defaults to the account menu's own sign-out. */
    onSignOut?: () => void;
    /** Below lg the sidebar is hidden, so the header carries this action. */
    onCreateProject: () => void;
    onImportZip: () => void;
    creating: boolean;
    /** The wide-screen sidebar folds to an icon rail; the button sits where the admin header has it. */
    sidebarCollapsed?: boolean;
    onToggleSidebar?: () => void;
}

/**
 * The bar above the project list. It is as tall as the sidebar's logo band,
 * so the two bottom borders form one line, and carries only the account
 * controls; the page title and search sit with the content below.
 */
export const DashboardHeader = ({
    user,
    onSignOut,
    onCreateProject,
    onImportZip,
    creating,
    sidebarCollapsed = false,
    onToggleSidebar,
}: DashboardHeaderProps) => {
    const { t } = useT();
    return (
    <header className="flex h-full items-center justify-between gap-4">
        <div className="lg:hidden">
            <Link
                href="/"
                aria-label={t("LaTeX Studio home")}
                title={t("Home")}
                className="block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-line"
            >
                <Logo size="sm" />
            </Link>
        </div>

        <div className="hidden items-center gap-2 lg:flex">
            {onToggleSidebar && (
                <button
                    type="button"
                    onClick={onToggleSidebar}
                    aria-controls="dashboard-sidebar"
                    aria-expanded={!sidebarCollapsed}
                    aria-label={sidebarCollapsed ? t("Expand the sidebar") : t("Collapse the sidebar")}
                    title={sidebarCollapsed ? t("Expand the sidebar") : t("Collapse the sidebar")}
                    className="-ml-2 grid size-9 cursor-pointer place-items-center rounded text-ink-muted transition-colors hover:bg-canvas-accent hover:text-brand"
                >
                    <Menu className="size-5" aria-hidden />
                </button>
            )}
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{t("FTISU Research Lab · LaTeX Studio")}</p>
        </div>

        <div className="flex items-center gap-2">
            <div className="lg:hidden">
                <CreateProjectMenu compact onCreateBlank={onCreateProject} onImportZip={onImportZip} busy={creating} />
            </div>

            {/* The interface language sits in every header, beside the notifications. */}
            <LanguageSwitcher />
            <NotificationBell />

            <AccountMenu user={user ?? undefined} onSignOut={onSignOut} />
        </div>
    </header>
);
};

const tabClass = (active: boolean) => cn(
    "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors",
    active
        ? "border-brand bg-brand text-brand-ink"
        : "border-line-strong bg-surface text-ink-muted hover:border-brand hover:text-brand"
);

/**
 * On phones, where the sidebar is hidden, its views as a row of tabs. On the dashboard
 * they switch the view in place; on other pages, such as the profile, they link to it.
 */
export const ProjectViewTabs = ({
    activeView,
    onViewChange,
}: {
    activeView?: ProjectView;
    onViewChange?: (view: ProjectView) => void;
}) => {
    const { t } = useT();
    return (
    <nav aria-label={t("Project views")} className="-mx-1 overflow-x-auto px-1 lg:hidden">
        <div className="flex min-w-max gap-2">
            {MOBILE_VIEWS.map(({ id, label, icon: Icon }) => onViewChange ? (
                <button
                    key={id}
                    type="button"
                    onClick={() => onViewChange(id)}
                    aria-current={activeView === id ? "page" : undefined}
                    className={tabClass(activeView === id)}
                >
                    <Icon className="size-4" aria-hidden /> {t(label)}
                </button>
            ) : (
                <Link key={id} href={dashboardViewHref(id)} className={tabClass(false)}>
                    <Icon className="size-4" aria-hidden /> {t(label)}
                </Link>
            ))}
            <Link href="/conferences" className={tabClass(false)}>
                <GraduationCap className="size-4" aria-hidden />{" "}{t("Conferences")}</Link>
        </div>
    </nav>
);
};

interface DashboardHeadingProps {
    title: string;
    query: string;
    onQueryChange: (value: string) => void;
    searchPlaceholder: string;
    activeView: ProjectView;
    onViewChange: (view: ProjectView) => void;
}

/** The page title and search at the top of the content; on phones also the views the sidebar holds on wide screens. */
export const DashboardHeading = ({
    title,
    query,
    onQueryChange,
    searchPlaceholder,
    activeView,
    onViewChange,
}: DashboardHeadingProps) => {
    const { t } = useT();
    return (
    <div className="mb-5 flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="font-display text-[22px] font-bold tracking-tight text-ink">{title}</h1>
            <SearchInput
                value={query}
                onChange={onQueryChange}
                placeholder={searchPlaceholder}
                label={t("Search projects")}
                className="sm:max-w-md"
            />
        </div>

        <ProjectViewTabs activeView={activeView} onViewChange={onViewChange} />
    </div>
);
};
