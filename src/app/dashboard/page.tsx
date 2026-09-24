"use client";

import { useMemo, useState } from "react";
import { DashboardHeader } from "@/features/projects/components/DashboardHeader";
import { ProjectTable } from "@/features/projects/components/ProjectTable";
import { Sidebar } from "@/features/projects/components/Sidebar";
import { useDashboard } from "@/features/projects/hooks/useDashboard";
import { SHARING_ENABLED, SUPPORTS_PROJECT_ACTIONS, MOCK_MODE } from "@/lib/capabilities";
import { useAuthStore } from "@/stores/useAuthStore";
import { ShareProjectDialog } from "@/features/sharing";
import type { ProjectView } from "@/features/projects/types/project.type";
import type { IProject } from "@/features/projects/types/project.type";

const VIEW_COPY: Record<ProjectView, { title: string; empty: string; description: string }> = {
    all: {
        title: "All projects",
        empty: "Chưa có dự án nào",
        description: "Tạo tài liệu đầu tiên và nó sẽ xuất hiện ở đây.",
    },
    shared: {
        title: "Shared with you",
        empty: "Chưa có project được chia sẻ",
        description: "Những project người khác chia sẻ với bạn sẽ xuất hiện ở đây.",
    },
    archived: {
        title: "Archived projects",
        empty: "Chưa có project lưu trữ",
        description: "Các project đã lưu trữ sẽ xuất hiện ở đây.",
    },
    trashed: {
        title: "Trashed projects",
        empty: "Thùng rác đang trống",
        description: "Các project đã chuyển vào thùng rác sẽ xuất hiện ở đây.",
    },
};

export default function DashboardPage() {
    const [query, setQuery] = useState("");
    const [activeView, setActiveView] = useState<ProjectView>('all');
    const [sharingProject, setSharingProject] = useState<IProject | null>(null);
    const {
        projects,
        loading,
        error,
        handleCreateProject,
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

    return (
        <div className="flex min-h-dvh bg-canvas">
            <Sidebar
                activeView={activeView}
                onViewChange={(view) => {
                    setActiveView(view);
                    setQuery("");
                }}
                onCreateProject={handleCreateProject}
            />

            <main
                id="main-content"
                tabIndex={-1}
                className="flex h-dvh flex-1 flex-col overflow-hidden outline-none lg:ml-64"
            >
                <div className="sticky top-0 z-[var(--z-header)] border-b border-chrome-line bg-chrome px-5 sm:px-8">
                    <DashboardHeader
                        user={user}
                        query={query}
                        onQueryChange={setQuery}
                        onSignOut={handleSignOut}
                        onCreateProject={handleCreateProject}
                        title={currentView.title}
                        activeView={activeView}
                        onViewChange={(view) => {
                            setActiveView(view);
                            setQuery("");
                        }}
                        searchPlaceholder={`Search in ${currentView.title.toLowerCase()}…`}
                    />
                </div>

                <div className="scrollbar-slim flex-1 overflow-y-auto px-5 py-6 sm:px-8">
                    {MOCK_MODE && (
                        <p className="mb-4 rounded-lg border border-warn-line bg-warn-soft px-4 py-2.5 text-[13px] text-warn-ink">
                            Đang chạy ở <strong>chế độ mock</strong> — dữ liệu lưu trong trình duyệt,
                            không gọi backend.
                        </p>
                    )}

                    {error && (
                        <p className="mb-4 rounded-lg border border-danger-line bg-danger-soft px-4 py-2.5 text-[13px] text-danger-ink">
                            {error}
                        </p>
                    )}

                    <ProjectTable
                        key={activeView}
                        projects={visibleProjects}
                        loading={loading}
                        canManage={SUPPORTS_PROJECT_ACTIONS}
                        onDelete={handleDeleteProject}
                        onRename={handleRenameProject}
                        onClone={handleCloneProject}
                        onArchive={handleArchiveProject}
                        onTrash={handleTrashProject}
                        onRestore={handleRestoreProject}
                        onShare={SHARING_ENABLED ? setSharingProject : undefined}
                        onCreateProject={handleCreateProject}
                        isFiltered={query.trim().length > 0}
                        view={activeView}
                        emptyTitle={currentView.empty}
                        emptyDescription={currentView.description}
                        showCreateAction={activeView === 'all'}
                    />

                    {!loading && visibleProjects.length > 0 && (
                        <p className="mt-5 text-center text-xs font-medium text-ink-subtle">
                            Hiển thị {visibleProjects.length} dự án
                        </p>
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
        </div>
    );
}
