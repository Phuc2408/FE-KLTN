"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { projectService } from "../services/project.service";
import { useT } from "@/lib/i18n";

/**
 * "New project" from the sidebar: a blank project or a ZIP import, then the
 * editor. Shared by every page that shows the project sidebar, so the button
 * works the same on the dashboard and on the profile page.
 */
export function useProjectCreation(onError: (message: string | null) => void) {
    const { t } = useT();
    const router = useRouter();
    const lock = useRef(false);
    const [creating, setCreating] = useState(false);
    const [creationStatus, setCreationStatus] = useState<string | null>(null);

    const run = async (firstStep: string, create: () => Promise<string | undefined>, failure: string) => {
        if (lock.current) return;
        lock.current = true;
        setCreating(true);
        onError(null);
        setCreationStatus(firstStep);
        try {
            const projectId = await create();
            if (projectId) router.push(`/editor/${projectId}`);
        } catch (err) {
            onError(err instanceof Error ? err.message : failure);
        } finally {
            lock.current = false;
            setCreating(false);
            setCreationStatus(null);
        }
    };

    const createBlankProject = () => run(
        t("Creating a blank project…"),
        async () => (await projectService.create(t("Untitled document"))).projectId,
        t("Could not create the project. Please try again."),
    );

    const importProjectZip = (file: File) => run(
        t("Reading the ZIP file…"),
        async () => {
            const { importProjectZip: importZip } = await import("../services/project-import.service");
            return (await importZip(file, (message, values) => setCreationStatus(t(message, values)))).projectId;
        },
        t("Could not import the project from the ZIP file. Please try again."),
    );

    return { creating, creationStatus, createBlankProject, importProjectZip };
}
