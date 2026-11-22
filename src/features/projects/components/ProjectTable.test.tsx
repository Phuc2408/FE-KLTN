import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PaperLink } from "@/features/conferences/types/conference.type";
import type { ProjectDownload } from "../hooks/useProjectDownloads";
import type { IProject, ProjectView } from "../types/project.type";
import { ProjectTable } from "./ProjectTable";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const ACCENT_BAR = "group-hover:shadow-[inset_3px_0_0_var(--brand)]";

describe("ProjectTable", () => {
    let container: HTMLDivElement;
    let root: Root;

    const renderTable = (view: ProjectView, paperLinks?: Map<string, PaperLink>, projects = [{ id: "1", title: "Luận văn" } as IProject], loading = false) =>
        act(async () =>
            root.render(
                createElement(ProjectTable, {
                    projects,
                    loading,
                    canManage: true,
                    onDelete: () => {},
                    onRename: () => {},
                    onClone: () => {},
                    onArchive: () => {},
                    onTrash: () => {},
                    onRestore: () => {},
                    view,
                    paperLinks,
                })
            )
        );

    const row = () => container.querySelector("tbody tr");

    beforeEach(() => {
        vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
        container = document.createElement("div");
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    it("cuts a long title instead of letting it stretch the table, and keeps it readable on hover", async () => {
        await renderTable("all");

        const title = row()?.querySelector("td p");

        expect(row()?.querySelector("td")?.className).toContain("max-w-0");
        expect(title?.className).toContain("truncate");
        expect(title?.getAttribute("title")).toBe("Luận văn");
    });

    it("moves the owner and date under the title when their columns have no room", async () => {
        await renderTable("all");

        const details = row()?.querySelectorAll("td p")[1];

        expect(details?.className).toContain("@4xl:hidden");
        expect(details?.textContent).toContain("You");
        expect(details?.querySelector("span")?.className).toContain("@2xl:hidden");
    });

    it("names the conference of a project that is a paper, in a small grey line", async () => {
        await renderTable("all");
        expect(row()?.textContent).not.toContain("RIVF");

        await renderTable("all", new Map([["1", {
            projectId: "1", paperId: "p", paperTitle: "Bài A", status: "draft",
            conferenceId: "c", conferenceName: "RIVF 2026", groupName: "Nhóm A",
        }]]));
        const line = [...(row()?.querySelectorAll("td p") ?? [])].find((item) => item.textContent?.includes("RIVF 2026"));

        expect(line?.className).toContain("text-ink-subtle");
        expect(line?.className).toContain("text-xs");
        expect(line?.getAttribute("title")).toBe("Paper of Nhóm A at RIVF 2026");
    });

    it("does not reuse the table head's colour for a hovered row", async () => {
        await renderTable("all");

        expect(container.querySelector("thead tr")?.className).toContain("bg-band");
        expect(row()?.className).toContain("hover:bg-row-highlight");
        expect(row()?.className).not.toContain("hover:bg-band");
    });

    it("marks a row that opens on click with an accent bar", async () => {
        await renderTable("all");

        expect(row()?.querySelector("td")?.className).toContain(ACCENT_BAR);
    });

    it("leaves the accent bar off a trashed row, which cannot be opened", async () => {
        await renderTable("trashed");

        expect(row()?.className).toContain("hover:bg-row-highlight");
        expect(row()?.querySelector("td")?.className).not.toContain(ACCENT_BAR);
    });

    it("shows only the empty message, without column names, when there is nothing to list", async () => {
        await renderTable("archived", undefined, []);

        expect(container.querySelector("table")).toBeNull();
        // The heading band and its rule stay, blank, above the message.
        expect(container.querySelector("[aria-hidden].bg-band.border-b")?.textContent?.trim()).toBe("");
        expect(container.textContent).toContain("No projects yet");
        expect(container.textContent).not.toContain("Last modified");
    });

    const renderWithDownloads = (
        downloads: Record<string, ProjectDownload> = {},
        handlers: { onDownloadZip?: () => void; onDownloadPdf?: () => void; onClone?: () => void } = {},
        projects = [{ id: "1", title: "Luận văn" } as IProject],
    ) =>
        act(async () => root.render(createElement(ProjectTable, {
            projects, loading: false, canManage: true,
            onDelete: () => {}, onRename: () => {}, onClone: handlers.onClone ?? (() => {}), onArchive: () => {}, onTrash: () => {}, onRestore: () => {},
            onDownloadZip: handlers.onDownloadZip ?? (() => {}), onDownloadPdf: handlers.onDownloadPdf ?? (() => {}),
            downloads, view: "all",
        })));

    const actions = () => row()!.querySelector("td:last-child > div")!;
    const buttonNamed = (name: string) => row()!.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);

    it("puts copying and downloading beside the menu, which holds renaming, archiving and the trash", async () => {
        await renderWithDownloads();
        const trigger = row()!.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!;

        expect([...actions().querySelectorAll("button")].map((button) => button.title)).toEqual(["Duplicate", "Download ZIP", "Download PDF", "Options"]);
        await act(async () => trigger.click());
        const items = [...document.querySelectorAll("[role=menuitem]")].map((item) => item.textContent);
        expect(items).toEqual(["Rename", "Archive", "Move to the trash"]);
        expect(items.some((item) => item?.includes("Luận văn"))).toBe(false);
    });

    it("shows a row's buttons on hover only, but keeps them while one has focus or the menu is open", async () => {
        await renderWithDownloads();

        expect(actions().className).toContain("[@media(hover:hover)]:opacity-0");
        expect(actions().className).toContain("group-hover:opacity-100");
        expect(actions().className).toContain("focus-within:opacity-100");
        expect(actions().className).toContain("has-[[aria-expanded=true]]:opacity-100");
    });

    it("copies or downloads a project without opening it", async () => {
        const onClone = vi.fn();
        const onDownloadZip = vi.fn();
        const onDownloadPdf = vi.fn();
        push.mockClear();
        await renderWithDownloads({}, { onClone, onDownloadZip, onDownloadPdf });

        await act(async () => buttonNamed("Duplicate")!.click());
        await act(async () => buttonNamed("Download ZIP")!.click());
        await act(async () => buttonNamed("Download PDF")!.click());

        expect(onClone).toHaveBeenCalledWith("1");
        expect(onDownloadZip).toHaveBeenCalledWith(expect.objectContaining({ id: "1" }));
        expect(onDownloadPdf).toHaveBeenCalledWith(expect.objectContaining({ id: "1" }));
        expect(push).not.toHaveBeenCalled();
    });

    it("says the PDF is compiling, and keeps the buttons in view, until it is downloaded", async () => {
        await renderWithDownloads({ "1": { kind: "pdf", status: "busy", message: "Compiling the PDF…" } });

        expect(row()!.querySelector("[role=status]")?.textContent).toBe("Compiling the PDF…");
        expect(buttonNamed("Download PDF")!.getAttribute("aria-busy")).toBe("true");
        expect(buttonNamed("Download PDF")!.disabled).toBe(true);
        expect(buttonNamed("Download ZIP")!.disabled).toBe(true);
        expect(buttonNamed("Download ZIP")!.hasAttribute("aria-busy")).toBe(false);
        expect(actions().className).not.toContain("opacity-0");
    });

    it("says in the row why a download failed", async () => {
        await renderWithDownloads({ "1": { kind: "pdf", status: "failed", message: "The project did not compile. Open it to see the errors." } });

        expect(row()!.querySelector("[role=alert]")?.textContent).toBe("The project did not compile. Open it to see the errors.");
        expect(buttonNamed("Download PDF")!.disabled).toBe(false);
    });

    it("keeps the menu's place empty on a project shared with you, which you cannot rename or archive", async () => {
        await renderWithDownloads({}, {}, [{ id: "1", title: "Luận văn", access: "shared", role: "viewer" } as IProject]);

        expect(row()!.querySelector('button[aria-haspopup="menu"]')).toBeNull();
        expect(actions().lastElementChild?.matches("span[aria-hidden].size-8")).toBe(true);
        expect(buttonNamed("Download PDF")).not.toBeNull();
    });

    it("opens the menu without opening the project, and runs an item without opening it either", async () => {
        const onRename = vi.fn();
        push.mockClear();
        await act(async () => root.render(createElement(ProjectTable, {
            projects: [{ id: "1", title: "Luận văn" } as IProject], loading: false, canManage: true,
            onDelete: () => {}, onRename, onClone: () => {}, onArchive: () => {}, onTrash: () => {}, onRestore: () => {}, view: "all",
        })));
        await act(async () => row()!.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!.click());
        await act(async () => [...document.querySelectorAll<HTMLButtonElement>("[role=menuitem]")].find((item) => item.textContent === "Archive")!.click());

        expect(push).not.toHaveBeenCalled();
    });

    it("offers restoring and deleting for good in the trash", async () => {
        await renderTable("trashed");
        await act(async () => row()!.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!.click());

        expect([...document.querySelectorAll("[role=menuitem]")].map((item) => item.textContent)).toEqual(["Restore", "Delete permanently"]);
    });

    it("keeps the column names over the loading rows", async () => {
        await renderTable("all", undefined, [], true);

        expect(container.querySelector("thead")).not.toBeNull();
    });
});
