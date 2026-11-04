"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { clientApi } from '@/lib/api-instance';
import { getRefreshToken } from '@/lib/auth/session';
import { useAuthStore } from '@/stores/useAuthStore';
import { IUserProfileRes } from '@/types/user.type';
import { authService } from '@/features/auth/services/auth.service';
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
    const { setLogout, setUser } = useAuthStore();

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

    const handleDeleteProject = async (id: string) => {
        const project = projects.find((item) => item.id === id);
        const confirmed = await confirm({
            title: 'Xoá vĩnh viễn dự án?',
            subject: project?.title,
            description: 'Dự án và toàn bộ tệp bên trong sẽ bị xoá. Thao tác này không hoàn tác được.',
            confirmLabel: 'Xoá vĩnh viễn',
        });
        if (!confirmed) {
            return;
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

    const handleSignOut = async () => {
        const refreshToken = getRefreshToken();
        try {
            if (refreshToken) await authService.logout(refreshToken);
        } catch (error) {
            console.error('Logout request failed:', error);
        } finally {
            setLogout();
            router.push("/auth/login");
        }
    };

    return {
        projects,
        loading,
        error,
        creating,
        creationStatus,
        confirmDialog,
        refetch: fetchProjects,
        handleCreateProject,
        handleImportProject,
        handleDeleteProject,
        handleRenameProject,
        handleCloneProject,
        handleArchiveProject: (id: string) => handleSetProjectStatus(id, 'archived'),
        handleTrashProject: (id: string) => handleSetProjectStatus(id, 'trashed'),
        handleRestoreProject: (id: string) => handleSetProjectStatus(id, 'active'),
        handleSignOut,
    };
};
