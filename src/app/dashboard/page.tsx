"use client";

import { useMemo, useRef, useState } from "react";
import { paginate, Pagination } from "@/components/ui/Pagination";
import { DashboardHeader } from "@/features/projects/components/DashboardHeader";
import { ProjectTable } from "@/features/projects/components/ProjectTable";
import { Sidebar } from "@/features/projects/components/Sidebar";
import { useDashboard } from "@/features/projects/hooks/useDashboard";
import { SHARING_ENABLED, SUPPORTS_PROJECT_ACTIONS, MOCK_MODE } from "@/lib/capabilities";
import { useAuthStore } from "@/stores/useAuthStore";
import { ShareProjectDialog } from "@/features/sharing";
import type { ProjectView } from "@/features/projects/types/project.type";
import type { IProject } from "@/features/projects/types/project.type";

const PROJECTS_PER_PAGE = 10;

const VIEW_COPY: Record<ProjectView, { title: string; searchPlaceholder: string; empty: string; description: string }> = {
    all: {
        title: "Tất cả dự án",
        searchPlaceholder: "Tìm kiếm trong tất cả dự án…",
        empty: "Chưa có dự án nào",
        description: "Chọn “Tạo dự án” để bắt đầu với dự án trống hoặc nhập từ tệp ZIP.",
    },
    shared: {
        title: "Được chia sẻ với bạn",
        searchPlaceholder: "Tìm kiếm dự án được chia sẻ với bạn…",
        empty: "Chưa có dự án được chia sẻ",
        description: "Những dự án người khác chia sẻ với bạn sẽ xuất hiện ở đây.",
    },
    archived: {
        title: "Dự án đã lưu trữ",
        searchPlaceholder: "Tìm kiếm dự án đã lưu trữ…",
        empty: "Chưa có dự án lưu trữ",
        description: "Các dự án đã lưu trữ sẽ xuất hiện ở đây.",
    },
    trashed: {
        title: "Thùng rác",
        searchPlaceholder: "Tìm kiếm dự án trong thùng rác…",
        empty: "Thùng rác đang trống",
        description: "Các dự án đã chuyển vào thùng rác sẽ xuất hiện ở đây.",
    },
};

export default function DashboardPage() {
    const [query, setQuery] = useState("");
    const [activeView, setActiveView] = useState<ProjectView>('all');
    const [sharingProject, setSharingProject] = useState<IProject | null>(null);
    const [page, setPage] = useState(1);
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
        <div lang="vi" className="flex min-h-dvh bg-workspace">
            <input
                ref={zipInputRef}
                type="file"
                accept=".zip,application/zip,application/x-zip-compressed"
                aria-label="Chọn tệp ZIP để nhập dự án"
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
            />

            <main
                id="main-content"
                tabIndex={-1}
                className="flex h-dvh min-w-0 flex-1 flex-col overflow-hidden outline-none lg:ml-64"
            >
                <div className="sticky top-0 z-[var(--z-header)] border-b border-chrome-line bg-chrome px-5 sm:px-8">
                    <DashboardHeader
                        user={user}
                        query={query}
                        onQueryChange={changeQuery}
                        onSignOut={handleSignOut}
                        onCreateProject={handleCreateProject}
                        onImportZip={() => zipInputRef.current?.click()}
                        creating={creating}
                        title={currentView.title}
                        activeView={activeView}
                        onViewChange={changeView}
                        searchPlaceholder={currentView.searchPlaceholder}
                    />
                </div>

                {/* `relative` keeps absolutely placed content such as the sr-only page status
                    in this scroller; otherwise it stretches the document and adds a second scrollbar.
                    The stable gutter keeps the table equally wide whether or not a tab's list is long
                    enough to scroll. */}
                <div ref={contentRef} className="scrollbar-slim relative flex-1 overflow-y-auto px-5 py-6 [scrollbar-gutter:stable] sm:px-8">
                    {MOCK_MODE && (
                        <p className="mb-4 rounded-lg border border-warn-line bg-warn-soft px-4 py-2.5 text-[13px] text-warn-ink">
                            Đang chạy ở <strong>chế độ mock</strong> — dữ liệu lưu trong trình duyệt,
                            không gọi backend.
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
                                Trang {currentPage} trên {pageCount}, tổng {visibleProjects.length} dự án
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
