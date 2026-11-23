"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveBlob, saveUrl } from "@/lib/download";
import { pdfFileName, zipFileName } from "@/lib/format";
import { msg } from "@/lib/i18n";
import { projectService } from "../services/project.service";
import type { IProject } from "../types/project.type";

/** What a project's row says while a download is fetched, or why the last one failed. */
export interface ProjectDownload {
    kind: "zip" | "pdf";
    status: "busy" | "failed";
    /** In English; the table translates it. */
    message: string;
}

type EditorService = typeof import("@/features/editor/services/editor.service").editorService;

const POLL_INTERVAL_MS = 1000;
/** Longer than the worker lets a compile run, so only a lost job gets this far. */
const COMPILE_TIMEOUT_MS = 5 * 60 * 1000;
/** A failure stays on the row long enough to read, then the row goes back to normal. */
const FAILURE_SHOWN_MS = 10_000;

/** A failure whose message is meant for the row as it is. */
class DownloadError extends Error {}
/** The page went away mid-download; nothing is shown or saved. */
class Abandoned extends Error {}

/**
 * Downloads from the dashboard: a project's sources as a ZIP, and its PDF.
 * The PDF is compiled first, so it matches the sources; viewers, who cannot
 * compile, get the latest PDF an editor built.
 */
export function useProjectDownloads() {
    const [downloads, setDownloads] = useState<Record<string, ProjectDownload>>({});
    const mounted = useRef(false);
    const failureTimers = useRef(new Map<string, number>());

    useEffect(() => {
        mounted.current = true;
        const timers = failureTimers.current;
        return () => {
            mounted.current = false;
            timers.forEach((timer) => window.clearTimeout(timer));
            timers.clear();
        };
    }, []);

    const show = useCallback((projectId: string, download: ProjectDownload | null) => {
        if (!mounted.current) return;
        window.clearTimeout(failureTimers.current.get(projectId));
        failureTimers.current.delete(projectId);

        const update = (next: ProjectDownload | null) => setDownloads((current) => {
            const rest = { ...current };
            delete rest[projectId];
            return next ? { ...rest, [projectId]: next } : rest;
        });
        update(download);
        if (download?.status === "failed") {
            failureTimers.current.set(projectId, window.setTimeout(() => {
                failureTimers.current.delete(projectId);
                update(null);
            }, FAILURE_SHOWN_MS));
        }
    }, []);

    const stillHere = () => {
        if (!mounted.current) throw new Abandoned();
    };

    /** Compiles the project and returns its PDF's path once the job has finished. */
    const compile = async (editorService: EditorService, projectId: string) => {
        const queued = await editorService.compileProject(projectId);
        const deadline = Date.now() + COMPILE_TIMEOUT_MS;

        for (let attempt = 0; ; attempt += 1) {
            if (attempt > 0) await new Promise((resolve) => window.setTimeout(resolve, POLL_INTERVAL_MS));
            stillHere();

            const job = await editorService.getCompileJob(projectId, queued.jobId);
            if (job.status === "succeeded") {
                return job.pdfUrl || `/projects/${projectId}/compilations/${queued.jobId}/pdf`;
            }
            if (job.status === "failed" || job.status === "cancelled") {
                throw new DownloadError(msg("The project did not compile. Open it to see the errors."));
            }
            if (Date.now() > deadline) {
                throw new DownloadError(msg("The compile is taking too long. Open the project and try again."));
            }
        }
    };

    const downloadZip = async (project: IProject) => {
        show(project.id, { kind: "zip", status: "busy", message: msg("Preparing the ZIP…") });
        try {
            const blob = await projectService.downloadZip(project.id);
            stillHere();
            saveBlob(blob, zipFileName(project.title));
            show(project.id, null);
        } catch (error) {
            if (error instanceof Abandoned) return;
            console.error("Failed to download the project as a ZIP:", error);
            show(project.id, { kind: "zip", status: "failed", message: msg("The ZIP could not be downloaded. Try again.") });
        }
    };

    const downloadPdf = async (project: IProject) => {
        // Viewers cannot compile, so they get the latest PDF someone else built.
        const canCompile = project.role ? project.role !== "viewer" : project.access !== "shared";
        show(project.id, {
            kind: "pdf",
            status: "busy",
            message: canCompile ? msg("Compiling the PDF…") : msg("Downloading the PDF…"),
        });

        try {
            const { editorService } = await import("@/features/editor/services/editor.service");
            let pdfPath: string;
            if (canCompile) {
                pdfPath = await compile(editorService, project.id);
                stillHere();
                show(project.id, { kind: "pdf", status: "busy", message: msg("Downloading the PDF…") });
            } else {
                const detail = await projectService.getById(project.id);
                if (!detail.pdfUrl) {
                    throw new DownloadError(msg("There is no PDF yet. Someone who can edit the project has to compile it first."));
                }
                pdfPath = detail.pdfUrl;
            }

            const resource = await editorService.getPdfPreviewResource(pdfPath);
            if (mounted.current) saveUrl(resource.url, pdfFileName(project.title));
            if (resource.revoke) window.setTimeout(() => URL.revokeObjectURL(resource.url), 1000);
            show(project.id, null);
        } catch (error) {
            if (error instanceof Abandoned) return;
            if (!(error instanceof DownloadError)) console.error("Failed to download the PDF:", error);
            show(project.id, {
                kind: "pdf",
                status: "failed",
                message: error instanceof DownloadError ? error.message : msg("The PDF could not be downloaded. Try again."),
            });
        }
    };

    return { downloads, downloadZip, downloadPdf };
}
