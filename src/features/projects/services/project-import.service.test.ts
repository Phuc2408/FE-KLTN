import { beforeEach, describe, expect, it, vi } from "vitest";
import { strToU8, zipSync } from "fflate";
import { readProjectArchive, importProjectZip } from "./project-import.service";
import { projectService } from "./project.service";
import { editorService } from "@/features/editor/services/editor.service";
import { mockStore } from "@/lib/mock/store";

vi.mock("@/lib/mock/config", () => ({ isMockEnabled: () => true, mockDelay: () => Promise.resolve() }));

const source = "\\documentclass{article}\n\\begin{document}\nTiếng Việt\n\\end{document}";
const archive = (files: Record<string, Uint8Array> = { "main.tex": strToU8(source) }) =>
    new File([zipSync(files)], "Luận văn.zip", { type: "application/zip" });

describe("project ZIP import", () => {
    beforeEach(() => {
        localStorage.clear();
        mockStore.reset();
    });

    it("imports nested text and binary files, removes the wrapper and selects the real main document", async () => {
        const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
        const file = archive({
            "thesis/paper.tex": strToU8(source),
            "thesis/chapters/intro.tex": strToU8("\\section{Giới thiệu}"),
            "thesis/references.bib": strToU8("@book{viet, title={Tiếng Việt}}"),
            "thesis/images/figure.png": png,
            "__MACOSX/._paper.tex": new Uint8Array(),
        });
        const progress = vi.fn();
        const { projectId } = await importProjectZip(file, progress);
        const project = await editorService.getProject(projectId);
        const { nodes } = await editorService.getProjectTree(projectId);
        expect(project.title).toBe("Luận văn");
        expect(nodes.some((node) => node.name === "thesis" || node.name === "main.tex" || node.name === "__MACOSX")).toBe(false);
        const main = nodes.find((node) => node.name === "paper.tex")!;
        expect(project.mainNodeId).toBe(main.id);
        expect((await editorService.getFileContent(projectId, main.id)).content).toBe(source);
        const chapter = nodes.find((node) => node.name === "intro.tex")!;
        expect(chapter.parentId).toBe(nodes.find((node) => node.name === "chapters")!.id);
        expect((await editorService.getFileContent(projectId, chapter.id)).content).toBe("\\section{Giới thiệu}");
        const image = nodes.find((node) => node.name === "figure.png")!;
        expect(image).toMatchObject({ type: "asset", parentId: nodes.find((node) => node.name === "images")!.id });
        expect(mockStore.getAsset(image.id)).toEqual({ dataUrl: "data:image/png;base64,iVBORw0KGgo=", mimeType: "image/png" });
        expect(progress).toHaveBeenLastCalledWith("Importing file {current}/{total}…", { current: 4, total: 4 });
        const saved = JSON.parse(localStorage.getItem("kltn-mock-db-v2")!);
        expect(saved.nodes.find((node: { id: string }) => node.id === main.id).content).toBe(source);
    });

    it("replaces the starter main.tex and prefers a document entry over a chapter called main.tex", async () => {
        expect((await readProjectArchive(archive({
            "main.tex": strToU8("\\section{A chapter}"), "document.tex": strToU8(source),
        }))).mainPath).toBe("document.tex");
        const { projectId } = await importProjectZip(archive());
        const { nodes } = await editorService.getProjectTree(projectId);
        expect(nodes.filter((node) => node.name === "main.tex")).toHaveLength(1);
        const main = nodes.find((node) => node.name === "main.tex")!;
        expect((await editorService.getFileContent(projectId, main.id)).content).toBe(source);
    });

    it.each([
        ["empty ZIP", () => archive({}), "contains no"],
        ["no LaTeX", () => archive({ "README.md": strToU8("Read me") }), ".tex"],
        ["path traversal", () => archive({ "../main.tex": strToU8(source) }), "invalid path"],
        ["absolute path", () => archive({ "/main.tex": strToU8(source) }), "invalid path"],
        ["path conflict", () => archive({ "foo": strToU8("x"), "foo/main.tex": strToU8(source) }), "same name as a folder"],
        ["invalid ZIP", () => new File(["bad zip"], "bad.zip"), "Could not extract"],
        ["wrong extension", () => new File(["text"], "main.tex"), ".zip"],
    ] as const)("rejects %s before creating a project", async (_name, create, message) => {
        const initial = mockStore.listProjects();
        await expect(importProjectZip(create())).rejects.toThrow(message);
        expect(mockStore.listProjects()).toEqual(initial);
    });

    it("limits compressed size, decompressed size and file count", async () => {
        await expect(readProjectArchive(new File([new Uint8Array(20 * 1024 * 1024 + 1)], "large.zip"))).rejects.toThrow("20 MB");
        await expect(readProjectArchive(archive({ "main.tex": new Uint8Array(50 * 1024 * 1024 + 1) }))).rejects.toThrow("50 MB");
        const files = Object.fromEntries(Array.from({ length: 501 }, (_, index) => [`${index}.tex`, new Uint8Array()]));
        await expect(readProjectArchive(archive(files))).rejects.toThrow("500 files");
    });

    it("deletes the incomplete project when a file upload fails", async () => {
        const initial = mockStore.listProjects();
        vi.spyOn(editorService, "uploadAsset").mockRejectedValueOnce(new Error("Image upload failed"));
        await expect(importProjectZip(archive({ "main.tex": strToU8(source), "figure.png": new Uint8Array([1]) })))
            .rejects.toThrow("Image upload failed");
        expect(mockStore.listProjects()).toEqual(initial);
    });

    it("reports the unfinished project when rollback also fails", async () => {
        vi.spyOn(editorService, "updateFileContent").mockRejectedValueOnce(new Error("Network error"));
        vi.spyOn(projectService, "delete").mockRejectedValueOnce(new Error("Network error"));
        await expect(importProjectZip(archive())).rejects.toThrow("incomplete project is still");
    });

    it("reports browser storage limits and rolls back instead of claiming a saved import", async () => {
        const initial = mockStore.listProjects();
        vi.spyOn(mockStore, "flush").mockImplementationOnce(() => { throw new Error("Not enough storage space in the browser."); });
        await expect(importProjectZip(archive())).rejects.toThrow("Not enough storage");
        expect(mockStore.listProjects()).toEqual(initial);
    });
});
