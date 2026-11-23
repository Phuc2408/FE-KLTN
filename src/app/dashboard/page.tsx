"use client";

import { useMemo, useRef, useState } from "react";
import { paginate } from "@/components/ui/Pagination";
import { TablePagination } from "@/components/ui/TablePagination";
import { DashboardHeading } from "@/features/projects/components/DashboardHeader";
import { ProjectTable } from "@/features/projects/components/ProjectTable";
import { dashboardViewHref } from "@/features/projects/components/Sidebar";
import { UserShell } from "@/features/projects/components/UserShell";
import { useDashboard } from "@/features/projects/hooks/useDashboard";
import { useProjectDownloads } from "@/features/projects/hooks/useProjectDownloads";
import { SHARING_ENABLED, SUPPORTS_PROJECT_ACTIONS, MOCK_MODE } from "@/lib/capabilities";
import { ShareProjectDialog } from "@/features/sharing";
import type { ProjectView } from "@/features/projects/types/project.type";
import type { IProject } from "@/features/projects/types/project.type";
import { msg, useT } from "@/lib/i18n";

const PROJECTS_PER_PAGE = 10;

const VIEW_COPY: Record<ProjectView, { title: string; searchPlaceholder: string; empty: string; description: string }> = {
    all: {
        title: msg("All projects"),
        searchPlaceholder: msg("Search all projects…"),
        empty: msg("No projects yet"),
        description: msg("Choose “New project” to start from a blank project or import a ZIP file."),
    },
    shared: {
        title: msg("Shared with you"),
        searchPlaceholder: msg("Search projects shared with you…"),
        empty: msg("No shared projects yet"),
        description: msg("Projects others share with you will appear here."),
    },
    archived: {
        title: msg("Archived projects"),
        searchPlaceholder: msg("Search archived projects…"),
        empty: msg("No archived projects"),
        description: msg("Projects you archive will appear here."),
    },
    trashed: {
        title: msg("Trash"),
        searchPlaceholder: msg("Search the trash…"),
        empty: msg("The trash is empty"),
        description: msg("Projects you move to the trash will appear here."),
    },
};

/**
 * The view named in the address, such as /dashboard?view=archived from the
 * sidebar on the profile page. The page renders only in the browser, once the
 * session check has passed, so the address is there to read.
 */
const viewFromAddress = (): ProjectView => {
    if (typeof window === "undefined") return "all";
    const view = new URLSearchParams(window.location.search).get("view");
    return view && view in VIEW_COPY ? (view as ProjectView) : "all";
};

export default function DashboardPage() {
    const { t, rich } = useT();
    const [query, setQuery] = useState("");
    const [activeView, setActiveView] = useState<ProjectView>(viewFromAddress);
    const [sharingProject, setSharingProject] = useState<IProject | null>(null);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(PROJECTS_PER_PAGE);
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
    const { downloads, downloadZip, downloadPdf } = useProjectDownloads();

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

    const { currentPage, pageCount, pageItems } = paginate(visibleProjects, page, pageSize);
    const firstShown = visibleProjects.length ? (currentPage - 1) * pageSize + 1 : 0;
    const lastShown = (currentPage - 1) * pageSize + pageItems.length;

    const changeView = (view: ProjectView) => {
        setActiveView(view);
        setQuery("");
        setPage(1);
        // Keep the address in step, so a reload or a shared link opens the same view.
        window.history.replaceState(null, "", dashboardViewHref(view));
    };

    const changeQuery = (value: string) => {
        setQuery(value);
        setPage(1);
    };

    const changePage = (nextPage: number) => {
        setPage(nextPage);
        contentRef.current?.scrollTo({ top: 0 });
    };

    const changePageSize = (size: number) => {
        setPageSize(size);
        changePage(1);
    };

    return (
        <>
            <UserShell
                activeView={activeView}
                onViewChange={changeView}
                onCreateProject={handleCreateProject}
                onImportZip={(file) => void handleImportProject(file)}
                creating={creating}
                onSignOut={handleSignOut}
                contentRef={contentRef}
            >
                <DashboardHeading
                    title={t(currentView.title)}
                    query={query}
                    onQueryChange={changeQuery}
                    searchPlaceholder={t(currentView.searchPlaceholder)}
                    activeView={activeView}
                    onViewChange={changeView}
                />

                {MOCK_MODE && (
                    <p className="mb-4 rounded-lg border border-warn-line bg-warn-soft px-4 py-2.5 text-[13px] text-warn-ink">
                        {rich("Running in <b>mock mode</b>: data stays in this browser and the backend is never called.", { b: (chunk) => <strong>{chunk}</strong> })}</p>
                )}

                {creationStatus && (
                    <p role="status" className="mb-4 rounded-lg border border-brand-line bg-brand-soft px-4 py-2.5 text-[13px] text-brand-soft-ink">
                        {t(creationStatus)}
                    </p>
                )}

                {error && (
                    <p role="alert" className="mb-4 rounded-lg border border-danger-line bg-danger-soft px-4 py-2.5 text-[13px] text-danger-ink">
                        {t(error)}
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
                    onDownloadZip={(project) => void downloadZip(project)}
                    onDownloadPdf={(project) => void downloadPdf(project)}
                    downloads={downloads}
                    isFiltered={query.trim().length > 0}
                    view={activeView}
                    paperLinks={paperLinks}
                    emptyTitle={t(currentView.empty)}
                    emptyDescription={t(currentView.description)}
                    footer={!loading && (
                        <TablePagination
                            page={currentPage}
                            pageCount={pageCount}
                            onPageChange={changePage}
                            pageSize={pageSize}
                            onPageSizeChange={changePageSize}
                            summary={visibleProjects.length
                                ? t(visibleProjects.length === 1 ? "Showing {first}–{last} of {total} project" : "Showing {first}–{last} of {total} projects", { first: firstShown, last: lastShown, total: visibleProjects.length })
                                : t("No projects to show")}
                        />
                    )}
                />

            </UserShell>
            {sharingProject && (
                <ShareProjectDialog
                    open
                    projectId={sharingProject.id}
                    projectTitle={sharingProject.title}
                    onClose={() => setSharingProject(null)}
                />
            )}
            {confirmDialog}
        </>
    );
}
