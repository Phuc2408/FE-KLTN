"use client";

import { useRef, type ReactNode, type Ref } from "react";
import { cn } from "@/lib/cn";
import { usePersistentFlag } from "@/lib/usePersistentFlag";
import { useAuthStore } from "@/stores/useAuthStore";
import type { ProjectView } from "../types/project.type";
import { DashboardHeader } from "./DashboardHeader";
import { Sidebar } from "./Sidebar";
import { useT } from "@/lib/i18n";

interface UserShellProps {
    children: ReactNode;
    /** The dashboard's current view; elsewhere the sidebar's views link back to the dashboard. */
    activeView?: ProjectView;
    onViewChange?: (view: ProjectView) => void;
    onCreateProject: () => void;
    onImportZip: (file: File) => void;
    creating: boolean;
    onSignOut?: () => void;
    /** The scrolling content area, for pages that scroll it back to the top. */
    contentRef?: Ref<HTMLDivElement>;
}

/**
 * The frame of a signed-in student's or lecturer's pages: the project sidebar,
 * which folds to an icon rail, and the bar with the notifications and account
 * menu above a scrolling content area. The dashboard and the profile share it.
 */
export function UserShell({
    children,
    activeView,
    onViewChange,
    onCreateProject,
    onImportZip,
    creating,
    onSignOut,
    contentRef,
}: UserShellProps) {
    const { t } = useT();
    const { user } = useAuthStore();
    // On wide screens the sidebar folds to an icon rail, remembered in this browser like the admin one.
    const [sidebarCollapsed, setSidebarCollapsed] = usePersistentFlag("dashboard-sidebar-collapsed", false);
    const zipInputRef = useRef<HTMLInputElement>(null);
    const chooseZip = () => zipInputRef.current?.click();

    return (
        <div className="flex min-h-dvh bg-canvas">
            <input
                ref={zipInputRef}
                type="file"
                accept=".zip,application/zip,application/x-zip-compressed"
                aria-label={t("Choose a ZIP file to import as a project")}
                className="hidden"
                disabled={creating}
                onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) onImportZip(file);
                }}
            />
            <Sidebar
                activeView={activeView}
                onViewChange={onViewChange}
                onCreateProject={onCreateProject}
                onImportZip={chooseZip}
                creating={creating}
                collapsed={sidebarCollapsed}
            />

            <main
                id="main-content"
                tabIndex={-1}
                className={cn("flex h-dvh min-w-0 flex-1 flex-col overflow-hidden outline-none transition-[margin] duration-200", sidebarCollapsed ? "lg:ml-20" : "lg:ml-64")}
            >
                {/* 4rem tall like the sidebar's logo band, so their bottom borders meet in one line. */}
                <div className="sticky top-0 z-[var(--z-header)] h-16 shrink-0 border-b border-chrome-line bg-chrome px-5 sm:px-8">
                    <DashboardHeader
                        user={user}
                        onSignOut={onSignOut}
                        onCreateProject={onCreateProject}
                        onImportZip={chooseZip}
                        creating={creating}
                        sidebarCollapsed={sidebarCollapsed}
                        onToggleSidebar={() => setSidebarCollapsed((current) => !current)}
                    />
                </div>

                {/* `relative` keeps absolutely placed content such as the sr-only page status
                    in this scroller; otherwise it stretches the document and adds a second scrollbar.
                    The stable gutter keeps the content equally wide whether or not it is long
                    enough to scroll. */}
                <div ref={contentRef} className="scrollbar-slim relative flex-1 overflow-y-auto px-5 py-6 [scrollbar-gutter:stable] sm:px-8">
                    {children}
                </div>
            </main>
        </div>
    );
}
