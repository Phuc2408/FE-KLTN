"use client";

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { clientApi } from '@/lib/api-instance';
import { SUPPORTS_PROPOSED_ENDPOINTS } from '@/lib/capabilities';
import { useAuthStore } from '@/stores/useAuthStore';
import { IUserProfileRes } from '@/types/user.type';
import { projectService } from '../services/project.service';
import { IProject, ProjectStatus } from '../types/project.type';

export const useDashboard = () => {
    const [projects, setProjects] = useState<IProject[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const router = useRouter();
    const { setLogout, setUser } = useAuthStore();

    const fetchProjects = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await projectService.getAll();
            setProjects(res.projects ?? []);
        } catch (err) {
            console.error("Fetch error:", err);
            setError("Không tải được danh sách dự án.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchProjects(); }, [fetchProjects]);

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
        try {
            const res = await projectService.create("Untitled Document");
            if (res.projectId) {
                router.push(`/editor/${res.projectId}`);
            }
        } catch (err) {
            console.error(err);
        }
    };

    /**
     * Deleting a project needs `DELETE /projects/:projectId/project`, which the
     * gateway does not implement yet — its `DELETE /projects/:nodeId` is
     * node-scoped and would not remove the project record.
     */
    const handleDeleteProject = async (id: string) => {
        if (!SUPPORTS_PROPOSED_ENDPOINTS) {
            return;
        }

        const project = projects.find((item) => item.id === id);
        if (!window.confirm(`Xoá dự án "${project?.title ?? ''}"? Thao tác này không hoàn tác được.`)) {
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
        if (!SUPPORTS_PROPOSED_ENDPOINTS || !title.trim()) {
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
        if (!SUPPORTS_PROPOSED_ENDPOINTS) {
            return;
        }

        try {
            await projectService.clone(id);
            await fetchProjects();
        } catch (err) {
            console.error(err);
        }
    };

    const handleSetProjectStatus = async (id: string, status: ProjectStatus) => {
        if (!SUPPORTS_PROPOSED_ENDPOINTS) {
            return;
        }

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

    const handleSignOut = () => {
        setLogout();
        router.push("/auth/login");
    };

    return {
        projects,
        loading,
        error,
        refetch: fetchProjects,
        handleCreateProject,
        handleDeleteProject,
        handleRenameProject,
        handleCloneProject,
        handleArchiveProject: (id: string) => handleSetProjectStatus(id, 'archived'),
        handleTrashProject: (id: string) => handleSetProjectStatus(id, 'trashed'),
        handleRestoreProject: (id: string) => handleSetProjectStatus(id, 'active'),
        handleSignOut,
    };
};
