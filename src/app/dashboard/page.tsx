"use client";

import { useMemo, useRef, useState } from "react";
import { paginate, Pagination } from "@/components/ui/Pagination";
import { DashboardHeader, DashboardHeading } from "@/features/projects/components/DashboardHeader";
import { ProjectTable } from "@/features/projects/components/ProjectTable";
import { Sidebar } from "@/features/projects/components/Sidebar";
import { useDashboard } from "@/features/projects/hooks/useDashboard";
import { SHARING_ENABLED, SUPPORTS_PROJECT_ACTIONS, MOCK_MODE } from "@/lib/capabilities";
import { cn } from "@/lib/cn";
import { usePersistentFlag } from "@/lib/usePersistentFlag";
import { useAuthStore } from "@/stores/useAuthStore";
import { ShareProjectDialog } from "@/features/sharing";
import type { ProjectView } from "@/features/projects/types/project.type";
import type { IProject } from "@/features/projects/types/project.type";

const PROJECTS_PER_PAGE = 10;

const VIEW_COPY: Record<ProjectView, { title: string; searchPlaceholder: string; empty: string; description: string }> = {
    all: {
        title: "All projects",
        searchPlaceholder: "Search all projects…",
        empty: "No projects yet",
        description: "Choose “New project” to start from a blank project or import a ZIP file.",
    },
    shared: {
        title: "Shared with you",
        searchPlaceholder: "Search projects shared with you…",
        empty: "No shared projects yet",
        description: "Projects others share with you will appear here.",
    },
    archived: {
        title: "Archived projects",
        searchPlaceholder: "Search archived projects…",
        empty: "No archived projects",
        description: "Projects you archive will appear here.",
    },
    trashed: {
        title: "Trash",
        searchPlaceholder: "Search the trash…",
        empty: "The trash is empty",
        description: "Projects you move to the trash will appear here.",
    },
};

export default function DashboardPage() {
    const [query, setQuery] = useState("");
    const [activeView, setActiveView] = useState<ProjectView>('all');
    const [sharingProject, setSharingProject] = useState<IProject | null>(null);
    const [page, setPage] = useState(1);
    // On wide screens the sidebar folds to an icon rail, remembered in this browser like the admin one.
    const [sidebarCollapsed, setSidebarCollapsed] = usePersistentFlag("dashboard-sidebar-collapsed", false);
    const zipInputRef = useRef<HTMLInputElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const {
        projects,
        loading,
        error,
        creating,
        creationStatus,
        confirmDialog,
        paperLinks,
        handleCreateProject,
        handleImportProject,
        handleDeleteProject,
        handleRenameProject,
        handleCloneProject,
        handleArchiveProject,
        handleTrashProject,
        handleRestoreProject,
        handleSignOut,
    } = useDashboard(activeView, query);

    const { user } = useAuthStore();

    const visibleProjects = useMemo(() => {
        const term = query.trim().toLowerCase();
        const inActiveView = projects.filter((project) => {
            const status = project.status ?? 'active';
            if (activeView === 'all') return status === 'active';
            if (activeView === 'shared') return status === 'active' && project.access === 'shared';
            return status === activeView;
        });

        return term
            ? inActiveView.filter((project) => project.title?.toLowerCase().includes(term))
            : inActiveView;
    }, [activeView, projects, query]);

    const currentView = VIEW_COPY[activeView];

    const { currentPage, pageCount, pageItems } = paginate(visibleProjects, page, PROJECTS_PER_PAGE);

    const changeView = (view: ProjectView) => {
        setActiveView(view);
        setQuery("");
        setPage(1);
    };

    const changeQuery = (value: string) => {
        setQuery(value);
        setPage(1);
    };

    const changePage = (nextPage: number) => {
        setPage(nextPage);
        contentRef.current?.scrollTo({ top: 0 });
    };

    return (
        <div className="flex min-h-dvh bg-canvas">
            <input
                ref={zipInputRef}
                type="file"
                accept=".zip,application/zip,application/x-zip-compressed"
                aria-label="Choose a ZIP file to import as a project"
                className="hidden"
                disabled={creating}
                onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void handleImportProject(file);
                }}
            />
            <Sidebar
                activeView={activeView}
                onViewChange={changeView}
                onCreateProject={handleCreateProject}
                onImportZip={() => zipInputRef.current?.click()}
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
                        onSignOut={handleSignOut}
                        onCreateProject={handleCreateProject}
                        onImportZip={() => zipInputRef.current?.click()}
                        creating={creating}
                        sidebarCollapsed={sidebarCollapsed}
                        onToggleSidebar={() => setSidebarCollapsed((current) => !current)}
                    />
                </div>

                {/* `relative` keeps absolutely placed content such as the sr-only page status
                    in this scroller; otherwise it stretches the document and adds a second scrollbar.
                    The stable gutter keeps the table equally wide whether or not a tab's list is long
                    enough to scroll. */}
                <div ref={contentRef} className="scrollbar-slim relative flex-1 overflow-y-auto px-5 py-6 [scrollbar-gutter:stable] sm:px-8">
                    <DashboardHeading
                        title={currentView.title}
                        query={query}
                        onQueryChange={changeQuery}
                        searchPlaceholder={currentView.searchPlaceholder}
                        activeView={activeView}
                        onViewChange={changeView}
                    />

                    {MOCK_MODE && (
                        <p className="mb-4 rounded-lg border border-warn-line bg-warn-soft px-4 py-2.5 text-[13px] text-warn-ink">
                            Running in <strong>mock mode</strong>: data stays in this browser
                            and the backend is never called.
                        </p>
                    )}

                    {creationStatus && (
                        <p role="status" className="mb-4 rounded-lg border border-brand-line bg-brand-soft px-4 py-2.5 text-[13px] text-brand-soft-ink">
                            {creationStatus}
                        </p>
                    )}

                    {error && (
                        <p role="alert" className="mb-4 rounded-lg border border-danger-line bg-danger-soft px-4 py-2.5 text-[13px] text-danger-ink">
                            {error}
                        </p>
                    )}

                    <ProjectTable
                        key={activeView}
                        projects={pageItems}
                        loading={loading}
                        canManage={SUPPORTS_PROJECT_ACTIONS}
                        onDelete={handleDeleteProject}
                        onRename={handleRenameProject}
                        onClone={handleCloneProject}
                        onArchive={handleArchiveProject}
                        onTrash={handleTrashProject}
                        onRestore={handleRestoreProject}
                        onShare={SHARING_ENABLED ? setSharingProject : undefined}
                        isFiltered={query.trim().length > 0}
                        view={activeView}
                        paperLinks={paperLinks}
                        emptyTitle={currentView.empty}
                        emptyDescription={currentView.description}
                    />

                    {!loading && visibleProjects.length > 0 && (
                        <div className="mt-5">
                            <Pagination page={currentPage} pageCount={pageCount} onPageChange={changePage} />
                            <p role="status" className="sr-only">
                                Page {currentPage} of {pageCount}, {visibleProjects.length} projects in total
                            </p>
                        </div>
                    )}
                </div>
            </main>
            {sharingProject && (
                <ShareProjectDialog
                    open
                    projectId={sharingProject.id}
                    projectTitle={sharingProject.title}
                    onClose={() => setSharingProject(null)}
                />
            )}
            {confirmDialog}
        </div>
    );
}
