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
                setError("Could not load the projects.");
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
        setCreationStatus("Creating a blank project…");
        try {
            const res = await projectService.create("Untitled document");
            if (res.projectId) {
                router.push(`/editor/${res.projectId}`);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not create the project. Please try again.");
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
        setCreationStatus("Reading the ZIP file…");
        try {
            const { importProjectZip } = await import('../services/project-import.service');
            const { projectId } = await importProjectZip(file, setCreationStatus);
            router.push(`/editor/${projectId}`);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not import the project from the ZIP file. Please try again.");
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
            setError(`“${project?.title ?? link.paperTitle}” is an approved paper in ${link.conferenceName}, so it cannot be deleted yet. Ask an administrator to remove it from the conference first.`);
            return false;
        }

        const confirmed = await confirm({
            title: permanent ? 'Delete the project and its conference paper permanently?' : 'Delete the project and its conference paper?',
            subject: project?.title,
            description: `This project is the paper “${link.paperTitle}” of ${link.groupName} in ${link.conferenceName}. `
                + 'Deleting the project also removes the paper from the conference: its submitted PDFs, comments and review history are lost, even if you restore the project later.'
                + (permanent ? ' This cannot be undone.' : ''),
            confirmLabel: 'Delete with the paper',
        });
        if (!confirmed) {
            return false;
        }

        try {
            await conferenceService.removePaper(link.paperId);
        } catch (err) {
            setError(conferenceErrorMessage(err, 'Could not remove the paper from the conference, so the project was kept.'));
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
                title: 'Delete the project permanently?',
                subject: project?.title,
                description: 'The project and all its files will be deleted. This cannot be undone.',
                confirmLabel: 'Delete permanently',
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
