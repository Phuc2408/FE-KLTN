"use client";

import { useMemo, useState } from "react";
import { DashboardHeader } from "@/features/projects/components/DashboardHeader";
import { ProjectTable } from "@/features/projects/components/ProjectTable";
import { Sidebar } from "@/features/projects/components/Sidebar";
import { useDashboard } from "@/features/projects/hooks/useDashboard";
import { SUPPORTS_PROPOSED_ENDPOINTS, MOCK_MODE } from "@/lib/capabilities";
import { useAuthStore } from "@/stores/useAuthStore";

export default function DashboardPage() {
    const {
        projects,
        loading,
        error,
        handleCreateProject,
        handleDeleteProject,
        handleRenameProject,
        handleCloneProject,
        handleSignOut,
    } = useDashboard();

    const { user } = useAuthStore();
    const [query, setQuery] = useState("");

    const visibleProjects = useMemo(() => {
        const term = query.trim().toLowerCase();
        if (!term) {
            return projects;
        }

        return projects.filter((project) => project.title?.toLowerCase().includes(term));
    }, [projects, query]);

    return (
        <div className="flex min-h-dvh bg-canvas">
            <Sidebar onCreateProject={handleCreateProject} />

            <main
                id="main-content"
                tabIndex={-1}
                className="flex h-dvh flex-1 flex-col overflow-hidden outline-none lg:ml-64"
            >
                <div className="sticky top-0 z-[var(--z-header)] border-b border-line bg-canvas/85 px-5 backdrop-blur-md sm:px-8">
                    <DashboardHeader
                        user={user}
                        query={query}
                        onQueryChange={setQuery}
                        onSignOut={handleSignOut}
                    />
                </div>

                <div className="scrollbar-slim flex-1 overflow-y-auto px-5 py-6 sm:px-8">
                    {MOCK_MODE && (
                        <p className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-[13px] text-amber-700 dark:text-amber-400">
                            Đang chạy ở <strong>chế độ mock</strong> — dữ liệu lưu trong trình duyệt,
                            không gọi backend.
                        </p>
                    )}

                    {error && (
                        <p className="mb-4 rounded-lg border border-danger-line bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger-ink">
                            {error}
                        </p>
                    )}

                    <ProjectTable
                        projects={visibleProjects}
                        loading={loading}
                        canManage={SUPPORTS_PROPOSED_ENDPOINTS}
                        onDelete={handleDeleteProject}
                        onRename={handleRenameProject}
                        onClone={handleCloneProject}
                        onCreateProject={handleCreateProject}
                        isFiltered={query.trim().length > 0}
                    />

                    {!loading && projects.length > 0 && (
                        <p className="mt-5 text-center text-xs font-medium text-ink-subtle">
                            Hiển thị {visibleProjects.length} / {projects.length} dự án
                        </p>
                    )}
                </div>
            </main>
        </div>
    );
}
