import { act, createElement, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { editorService } from "@/features/editor/services/editor.service";
import { saveBlob, saveUrl } from "@/lib/download";
import { projectService } from "../services/project.service";
import type { IProject } from "../types/project.type";
import { useProjectDownloads } from "./useProjectDownloads";

vi.mock("@/lib/download", () => ({ saveBlob: vi.fn(), saveUrl: vi.fn() }));
vi.mock("../services/project.service", () => ({ projectService: { downloadZip: vi.fn(), getById: vi.fn() } }));
vi.mock("@/features/editor/services/editor.service", () => ({
    editorService: { compileProject: vi.fn(), getCompileJob: vi.fn(), getPdfPreviewResource: vi.fn() },
}));

const PROJECT = { id: "p1", title: "Luận văn", access: "owner", role: "owner" } as IProject;
const VIEWED = { id: "p2", title: "Bài của nhóm", access: "shared", role: "viewer" } as IProject;
const job = (status: string, extra = {}) => ({ jobId: "j1", projectId: "p1", status, createdAt: "", updatedAt: "", ...extra });

describe("useProjectDownloads", () => {
    let root: Root;
    let element: HTMLDivElement;
    let current: ReturnType<typeof useProjectDownloads>;

    function Harness() {
        const state = useProjectDownloads();
        useEffect(() => {
            current = state;
        });
        return null;
    }

    beforeEach(async () => {
        vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
        vi.clearAllMocks();
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.mocked(editorService.compileProject).mockResolvedValue({ jobId: "j1", status: "Queued" } as never);
        vi.mocked(editorService.getPdfPreviewResource).mockResolvedValue({ url: "blob:pdf", revoke: false });
        element = document.createElement("div");
        document.body.appendChild(element);
        root = createRoot(element);
        await act(async () => root.render(createElement(Harness)));
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        element.remove();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("compiles the PDF first and saves it under the project's title", async () => {
        let finishCompile!: (value: ReturnType<typeof job>) => void;
        vi.mocked(editorService.getCompileJob).mockReturnValue(new Promise((resolve) => { finishCompile = resolve; }) as never);

        let download!: Promise<void>;
        await act(async () => { download = current.downloadPdf(PROJECT); });
        expect(current.downloads.p1).toEqual({ kind: "pdf", status: "busy", message: "Compiling the PDF…" });

        await act(async () => {
            finishCompile(job("succeeded", { pdfUrl: "/projects/p1/compilations/j1/pdf" }));
            await download;
        });
        expect(editorService.compileProject).toHaveBeenCalledWith("p1");
        expect(editorService.getPdfPreviewResource).toHaveBeenCalledWith("/projects/p1/compilations/j1/pdf");
        expect(saveUrl).toHaveBeenCalledWith("blob:pdf", "Luận văn.pdf");
        expect(current.downloads.p1).toBeUndefined();
    });

    it("says so on the row when the project does not compile, and saves nothing", async () => {
        vi.mocked(editorService.getCompileJob).mockResolvedValue(job("failed", { log: "! Undefined control sequence." }) as never);

        await act(async () => current.downloadPdf(PROJECT));

        expect(saveUrl).not.toHaveBeenCalled();
        expect(current.downloads.p1).toEqual({
            kind: "pdf",
            status: "failed",
            message: "The project did not compile. Open it to see the errors.",
        });
    });

    it("gives a viewer, who cannot compile, the latest PDF an editor built", async () => {
        vi.mocked(projectService.getById).mockResolvedValue({ pdfUrl: "/projects/p2/compilations/j0/pdf" } as never);

        await act(async () => current.downloadPdf(VIEWED));

        expect(editorService.compileProject).not.toHaveBeenCalled();
        expect(editorService.getPdfPreviewResource).toHaveBeenCalledWith("/projects/p2/compilations/j0/pdf");
        expect(saveUrl).toHaveBeenCalledWith("blob:pdf", "Bài của nhóm.pdf");
    });

    it("tells a viewer when no PDF has been built yet", async () => {
        vi.mocked(projectService.getById).mockResolvedValue({} as never);

        await act(async () => current.downloadPdf(VIEWED));

        expect(saveUrl).not.toHaveBeenCalled();
        expect(current.downloads.p2?.message).toBe("There is no PDF yet. Someone who can edit the project has to compile it first.");
    });

    it("saves the sources as a ZIP named after the project", async () => {
        const zip = new Blob(["PK"]);
        vi.mocked(projectService.downloadZip).mockResolvedValue(zip);

        await act(async () => current.downloadZip(PROJECT));

        expect(projectService.downloadZip).toHaveBeenCalledWith("p1");
        expect(saveBlob).toHaveBeenCalledWith(zip, "Luận văn.zip");
        expect(current.downloads.p1).toBeUndefined();
    });

    it("clears a failure from the row after a while", async () => {
        vi.useFakeTimers();
        try {
            vi.mocked(projectService.downloadZip).mockRejectedValue(new Error("offline"));
            await act(async () => current.downloadZip(PROJECT));
            expect(current.downloads.p1?.message).toBe("The ZIP could not be downloaded. Try again.");

            await act(async () => vi.advanceTimersByTime(10_000));
            expect(current.downloads.p1).toBeUndefined();
        } finally {
            vi.useRealTimers();
        }
    });
});
