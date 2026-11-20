import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateProjectMenu } from "./CreateProjectMenu";
import { ProjectTable } from "./ProjectTable";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe("project creation controls", () => {
    let container: HTMLDivElement;
    let root: Root;
    const createBlank = vi.fn();
    const importZip = vi.fn();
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

    async function renderMenu(props = {}) {
        await act(async () => root.render(createElement(CreateProjectMenu, {
            onCreateBlank: createBlank, onImportZip: importZip, ...props,
        })));
        return container.querySelector<HTMLButtonElement>("[aria-haspopup=menu]")!;
    }

    it("highlights a choice for hover and keyboard focus, not for the focus it gets on opening", async () => {
        const trigger = await renderMenu();
        await act(async () => trigger.click());

        for (const item of container.querySelectorAll("[role=menuitem]")) {
            expect(item.className).toContain("hover:bg-canvas-accent");
            expect(item.className).toContain("focus-visible:bg-canvas-accent");
            expect(item.className).not.toMatch(/(^|\s)focus:/);
        }
    });

    it.each([false, true])("offers blank and ZIP choices with compact=%s without creating on trigger click", async (compact) => {
        const trigger = await renderMenu({ compact });
        await act(async () => trigger.click());
        const items = container.querySelectorAll<HTMLButtonElement>("[role=menuitem]");
        expect(items).toHaveLength(2);
        expect(items[0].textContent).toContain("Blank project");
        expect(items[1].textContent).toContain("Import a ZIP file");
        expect(createBlank).not.toHaveBeenCalled();
        expect(importZip).not.toHaveBeenCalled();
        await act(async () => items[1].click());
        expect(importZip).toHaveBeenCalledOnce();
        expect(container.querySelector("[role=menu]")).toBeNull();

        await act(async () => trigger.click());
        await act(async () => container.querySelector<HTMLButtonElement>("[role=menuitem]")!.click());
        expect(createBlank).toHaveBeenCalledOnce();
    });

    it("supports keyboard navigation, Escape, and outside dismissal", async () => {
        const trigger = await renderMenu();
        await act(async () => trigger.click());
        const items = container.querySelectorAll<HTMLButtonElement>("[role=menuitem]");
        expect(document.activeElement).toBe(items[0]);
        await act(async () => items[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })));
        expect(document.activeElement).toBe(items[1]);
        await act(async () => items[1].dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
        expect(container.querySelector("[role=menu]")).toBeNull();
        expect(document.activeElement).toBe(trigger);
        await act(async () => trigger.click());
        await act(async () => document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })));
        expect(container.querySelector("[role=menu]")).toBeNull();
    });

    it("disables creation choices while a project is being created or imported", async () => {
        const trigger = await renderMenu({ busy: true });
        expect(trigger.disabled).toBe(true);
        await act(async () => trigger.click());
        expect(container.querySelector("[role=menu]")).toBeNull();
    });

    it("shows an empty state without a duplicate create button", async () => {
        await act(async () => root.render(createElement(ProjectTable, {
            projects: [], loading: false, canManage: true, view: "all",
            onDelete: vi.fn(), onRename: vi.fn(), onClone: vi.fn(),
            onArchive: vi.fn(), onTrash: vi.fn(), onRestore: vi.fn(),
        })));
        expect(container.textContent).toContain("No projects yet");
        expect(container.querySelector("button")).toBeNull();
    });
});
