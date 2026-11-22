import { strFromU8, unzipSync } from "fflate";
import { editorService } from "@/features/editor/services/editor.service";
import { projectService } from "./project.service";
import { isMockEnabled } from "@/lib/mock/config";
import { msg, type MessageValues } from "@/lib/i18n";

const MAX_ZIP_BYTES = 20 * 1024 * 1024;
const MAX_EXTRACTED_BYTES = 50 * 1024 * 1024;
const MAX_FILES = 500;
const TEXT_FILE = /\.(tex|bib|bst|cls|sty|txt|md|csv|tsv|json|xml|yaml|yml|cfg|def|clo|ist|svg|eps|latexmkrc)$/i;
const MIME_TYPES: Record<string, string> = {
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
    webp: "image/webp", pdf: "application/pdf", otf: "font/otf", ttf: "font/ttf",
};

const readBytes = (file: File) => new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(new Error(msg("Could not read the ZIP file.")));
    reader.readAsArrayBuffer(file);
});

/** Validate the entire archive before creating a project or uploading any files. */
export async function readProjectArchive(file: File) {
    if (!/\.zip$/i.test(file.name)) throw new Error(msg("Choose a file in .zip format."));
    if (file.size > MAX_ZIP_BYTES) throw new Error(msg("The ZIP file cannot be larger than 20 MB."));
    const bytes = await readBytes(file);
    let totalBytes = 0;
    let count = 0;
    const paths = new Set<string>();
    let extracted: ReturnType<typeof unzipSync>;
    try {
        extracted = unzipSync(bytes, { filter: (entry) => {
            const path = entry.name.replace(/\\/g, "/");
            if (path.startsWith("/") || /^[a-z]:/i.test(path) || path.includes("\0") || path.split("/").includes("..")) {
                throw new Error(msg("The ZIP file contains an invalid path."));
            }
            if (path.endsWith("/") || path.split("/").includes("__MACOSX") || path.split("/").pop() === ".DS_Store") return false;
            if (path.split("/").some((part) => !part || part === ".") || paths.has(path)) {
                throw new Error(msg("The ZIP file contains a duplicate or invalid path."));
            }
            paths.add(path);
            totalBytes += entry.originalSize;
            if (++count > MAX_FILES) throw new Error(msg("A project can have at most 500 files."));
            if (totalBytes > MAX_EXTRACTED_BYTES) throw new Error(msg("The extracted data cannot be larger than 50 MB."));
            return true;
        } });
    } catch (error) {
        if (error instanceof Error && /^(The ZIP file|A project|The extracted data)/.test(error.message)) throw error;
        throw new Error(msg("Could not extract the ZIP file. It may be damaged or password-protected."));
    }
    const entries = Object.entries(extracted).map(([path, data]) => ({ path: path.replace(/\\/g, "/"), data }));
    if (!entries.length) throw new Error(msg("The ZIP file contains no project files."));

    // ZIP exports often wrap the project in one outer directory.
    const wrapper = entries[0].path.split("/")[0] + "/";
    if (entries.every((entry) => entry.path.startsWith(wrapper))) {
        entries.forEach((entry) => { entry.path = entry.path.slice(wrapper.length); });
    }
    const files = new Set(entries.map((entry) => entry.path));
    for (const entry of entries) {
        const parts = entry.path.split("/");
        for (let depth = 1; depth < parts.length; depth++) {
            if (files.has(parts.slice(0, depth).join("/"))) throw new Error(msg("The ZIP file contains a file with the same name as a folder."));
        }
    }
    const texFiles = entries.filter((entry) => /\.tex$/i.test(entry.path));
    const documents = texFiles.filter((entry) => /\\documentclass(?:\s|\[|\{)/.test(strFromU8(entry.data)));
    const candidates = documents.length ? documents : texFiles;
    const main = candidates.find((entry) => entry.path === "main.tex")
        ?? candidates.find((entry) => /(^|\/)main\.tex$/i.test(entry.path)) ?? candidates[0];
    if (!main) throw new Error(msg("The ZIP file must contain at least one LaTeX (.tex) file."));
    return { entries, mainPath: main.path };
}

/** Uses the existing project/node/asset endpoints in both mock and backend modes. */
/** Progress arrives as an English message and its values, for the caller to translate. */
export async function importProjectZip(file: File, onProgress?: (message: string, values?: MessageValues) => void) {
    onProgress?.(msg("Extracting and checking the project…"));
    const { entries, mainPath } = await readProjectArchive(file);
    const { projectId } = await projectService.create(file.name.replace(/\.zip$/i, "").trim() || msg("Imported project"));
    try {
        const project = await editorService.getProject(projectId);
        const { nodes } = await editorService.getProjectTree(projectId);
        for (const node of nodes) {
            if (node.id !== project.rootNodeId && (!node.parentId || node.parentId === project.rootNodeId)) {
                await editorService.deleteNode(projectId, node.id);
            }
        }
        const folders = new Map<string, string>([["", project.rootNodeId]]);
        let mainNodeId = "";
        for (const [index, entry] of entries.entries()) {
            onProgress?.(msg("Importing file {current}/{total}…"), { current: index + 1, total: entries.length });
            const parts = entry.path.split("/");
            const name = parts.pop()!;
            let parentPath = "";
            for (const part of parts) {
                const path = parentPath ? `${parentPath}/${part}` : part;
                if (!folders.has(path)) {
                    const { nodeId } = await editorService.createNode(projectId, part, "folder", folders.get(parentPath));
                    folders.set(path, nodeId);
                }
                parentPath = path;
            }
            const parentId = folders.get(parentPath);
            if (TEXT_FILE.test(name) || name === ".latexmkrc" || name === "Makefile") {
                const { nodeId } = await editorService.createNode(projectId, name, "file", parentId);
                await editorService.updateFileContent(projectId, nodeId, strFromU8(entry.data));
                if (entry.path === mainPath) mainNodeId = nodeId;
            } else {
                const type = MIME_TYPES[name.split(".").pop()!.toLowerCase()] ?? "application/octet-stream";
                await editorService.uploadAsset(projectId, new File([entry.data], name, { type }), parentId);
            }
        }
        await projectService.setMainEntry(projectId, mainNodeId);
        if (isMockEnabled()) {
            const { mockStore } = await import("@/lib/mock/store");
            mockStore.flush();
        }
        return { projectId };
    } catch (error) {
        try {
            await projectService.delete(projectId);
        } catch {
            throw new Error(msg("The ZIP import failed. The incomplete project is still in your list; you can delete it and try again."), { cause: error });
        }
        throw error;
    }
}
