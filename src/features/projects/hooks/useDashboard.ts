"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { clientApi } from '@/lib/api-instance';
import { useAuthStore } from '@/stores/useAuthStore';
import { IUserProfileRes } from '@/types/user.type';
import { useSignOut } from '@/features/auth/hooks/useSignOut';
import { conferenceService } from '@/features/conferences/services/conference.service';
import type { PaperLink } from '@/features/conferences/types/conference.type';
import { conferenceErrorMessage } from '@/features/conferences/utils/paper';
import { projectService } from '../services/project.service';
import { IProject, ProjectStatus, ProjectView } from '../types/project.type';

export const useDashboard = (view: ProjectView = 'all', search = '') => {
    const [projects, setProjects] = useState<IProject[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const requestIdRef = useRef(0);
    const creationLock = useRef(false);
    const [creating, setCreating] = useState(false);
    const [creationStatus, setCreationStatus] = useState<string | null>(null);
    const { confirm, confirmDialog } = useConfirmDialog();

    const router = useRouter();
    const { user, setUser } = useAuthStore();
    /** Projects that are papers in a conference, by project id. */
    const [paperLinks, setPaperLinks] = useState<Map<string, PaperLink>>(() => new Map());
    const userEmail = user?.email;

    // Conferences answer as whoever is signed in, so wait for the profile.
    useEffect(() => {
        if (!userEmail) return;
        let isActive = true;
        conferenceService.listPaperLinks()
            .then(({ links }) => {
                if (isActive) setPaperLinks(new Map(links.map((link) => [link.projectId, link])));
            })
            .catch(() => {
                // Without conferences the list still works, just without their names.
            });
        return () => { isActive = false; };
    }, [userEmail]);

    const fetchProjects = useCallback(async () => {
        const requestId = ++requestIdRef.current;
        try {
            setLoading(true);
            setError(null);
            const res = await projectService.getAll(view, search);
            if (requestId === requestIdRef.current) {
                setProjects(res.projects ?? []);
            }
        } catch (err) {
            console.error("Fetch error:", err);
            if (requestId === requestIdRef.current) {
                setError("Không tải được danh sách dự án.");
            }
        } finally {
            if (requestId === requestIdRef.current) {
                setLoading(false);
            }
        }
    }, [search, view]);

    useEffect(() => {
        const timeoutId = window.setTimeout(() => void fetchProjects(), 250);
        return () => window.clearTimeout(timeoutId);
    }, [fetchProjects]);

    // Hydrate the signed-in user so the header can show a real name/avatar.
    useEffect(() => {
        let isActive = true;

        const fetchProfile = async () => {
            try {
                const { data } = await clientApi.get<void, IUserProfileRes>("/users/profile");
                if (isActive && data) {
                    setUser(data);
                }
            } catch (err) {
                console.error("Failed to load profile:", err);
            }
        };

        fetchProfile();

        return () => { isActive = false; };
    }, [setUser]);

    const handleCreateProject = async () => {
        if (creationLock.current) return;
        creationLock.current = true;
        setCreating(true);
        setError(null);
        setCreationStatus("Đang tạo dự án trống…");
        try {
            const res = await projectService.create("Tài liệu chưa đặt tên");
            if (res.projectId) {
                router.push(`/editor/${res.projectId}`);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "Không tạo được dự án. Hãy thử lại.");
        } finally {
            creationLock.current = false;
            setCreating(false);
            setCreationStatus(null);
        }
    };

    const handleImportProject = async (file: File) => {
        if (creationLock.current) return;
        creationLock.current = true;
        setCreating(true);
        setError(null);
        setCreationStatus("Đang đọc tệp ZIP…");
        try {
            const { importProjectZip } = await import('../services/project-import.service');
            const { projectId } = await importProjectZip(file, setCreationStatus);
            router.push(`/editor/${projectId}`);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Không nhập được dự án từ tệp ZIP. Hãy thử lại.");
        } finally {
            creationLock.current = false;
            setCreating(false);
            setCreationStatus(null);
        }
    };

    /**
     * A project that is a conference paper takes the paper with it, so the user
     * is told first. An approved paper is the advisor's to withdraw, so its
     * project is kept until then.
     */
    const removeConferencePaper = async (id: string, permanent: boolean) => {
        const link = paperLinks.get(id);
        if (!link) {
            return true;
        }
        const project = projects.find((item) => item.id === id);
        if (link.status === 'approved' || link.status === 'completed') {
            setError(`“${project?.title ?? link.paperTitle}” là bài đã được duyệt ở ${link.conferenceName} nên chưa xoá được. Nhờ thầy/cô gỡ bài khỏi hội nghị trước.`);
            return false;
        }

        const confirmed = await confirm({
            title: permanent ? 'Xoá vĩnh viễn dự án và bài ở hội nghị?' : 'Xoá dự án và bài ở hội nghị?',
            subject: project?.title,
            description: `Dự án này là bài “${link.paperTitle}” của ${link.groupName} ở hội nghị ${link.conferenceName}. `
                + 'Xoá dự án sẽ gỡ luôn bài khỏi hội nghị: các bản PDF đã gửi, góp ý và lịch sử duyệt sẽ mất, kể cả khi khôi phục dự án sau này.'
                + (permanent ? ' Thao tác này không hoàn tác được.' : ''),
            confirmLabel: 'Xoá cả bài',
        });
        if (!confirmed) {
            return false;
        }

        try {
            await conferenceService.removePaper(link.paperId);
        } catch (err) {
            setError(conferenceErrorMessage(err, 'Không gỡ được bài khỏi hội nghị nên dự án được giữ nguyên.'));
            return false;
        }
        setPaperLinks((current) => {
            const next = new Map(current);
            next.delete(id);
            return next;
        });
        return true;
    };

    const handleDeleteProject = async (id: string) => {
        const project = projects.find((item) => item.id === id);
        if (paperLinks.has(id)) {
            if (!(await removeConferencePaper(id, true))) return;
        } else {
            const confirmed = await confirm({
                title: 'Xoá vĩnh viễn dự án?',
                subject: project?.title,
                description: 'Dự án và toàn bộ tệp bên trong sẽ bị xoá. Thao tác này không hoàn tác được.',
                confirmLabel: 'Xoá vĩnh viễn',
            });
            if (!confirmed) {
                return;
            }
        }

        const snapshot = projects;
        setProjects((current) => current.filter((item) => item.id !== id));

        try {
            await projectService.delete(id);
        } catch (err) {
            console.error(err);
            setProjects(snapshot);
        }
    };

    const handleRenameProject = async (id: string, title: string) => {
        if (!title.trim()) {
            return;
        }

        const snapshot = projects;
        setProjects((current) =>
            current.map((item) => (item.id === id ? { ...item, title } : item))
        );

        try {
            await projectService.rename(id, title.trim());
        } catch (err) {
            console.error(err);
            setProjects(snapshot);
        }
    };

    const handleCloneProject = async (id: string) => {
        try {
            await projectService.clone(id);
            await fetchProjects();
        } catch (err) {
            console.error(err);
        }
    };

    const handleSetProjectStatus = async (id: string, status: ProjectStatus) => {
        const snapshot = projects;
        setProjects((current) => current.map((project) =>
            project.id === id ? { ...project, status } : project
        ));

        try {
            await projectService.setStatus(id, status);
        } catch (err) {
            console.error(err);
            setProjects(snapshot);
        }
    };

    const handleSignOut = useSignOut();

    return {
        projects,
        loading,
        error,
        creating,
        creationStatus,
        confirmDialog,
        paperLinks,
        refetch: fetchProjects,
        handleCreateProject,
        handleImportProject,
        handleDeleteProject,
        handleRenameProject,
        handleCloneProject,
        handleArchiveProject: (id: string) => handleSetProjectStatus(id, 'archived'),
        handleTrashProject: async (id: string) => {
            if (await removeConferencePaper(id, false)) {
                await handleSetProjectStatus(id, 'trashed');
            }
        },
        handleRestoreProject: (id: string) => handleSetProjectStatus(id, 'active'),
        handleSignOut,
    };
};
