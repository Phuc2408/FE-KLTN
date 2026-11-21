import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectViewTabs } from "./DashboardHeader";
import { dashboardViewHref, Sidebar } from "./Sidebar";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/link", async () => {
    const { createElement: h } = await import("react");
    return { default: (props: Record<string, unknown>) => h("a", props) };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("project navigation outside the dashboard", () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        container = document.createElement("div");
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    const sidebar = (props: Partial<Parameters<typeof Sidebar>[0]> = {}) =>
        act(async () => root.render(createElement(Sidebar, {
            onCreateProject: () => {},
            onImportZip: () => {},
            creating: false,
            ...props,
        })));
    const navLinks = () => [...container.querySelectorAll<HTMLAnchorElement>("nav a")].map((link) => [link.textContent, link.getAttribute("href")]);

    it("links each view back to the dashboard when the page has no views of its own", async () => {
        await sidebar();

        expect(navLinks()).toEqual([
            ["All projects", "/dashboard"],
            ["Shared with you", "/dashboard?view=shared"],
            ["Archived projects", "/dashboard?view=archived"],
            ["Trash", "/dashboard?view=trashed"],
            ["Conferences", "/conferences"],
        ]);
        expect(container.querySelector("[aria-current]")).toBeNull();
    });

    it("switches the view in place on the dashboard", async () => {
        const onViewChange = vi.fn();
        await sidebar({ activeView: "shared", onViewChange });

        expect(container.querySelector("nav button[aria-current=page]")?.textContent).toBe("Shared with you");
        await act(async () => [...container.querySelectorAll<HTMLButtonElement>("nav button")].find((b) => b.textContent === "Trash")!.click());
        expect(onViewChange).toHaveBeenCalledWith("trashed");
    });

    it("gives phones the same links as tabs", async () => {
        await act(async () => root.render(createElement(ProjectViewTabs)));

        expect(navLinks().map(([, href]) => href)).toEqual([
            "/dashboard",
            "/dashboard?view=shared",
            "/dashboard?view=archived",
            "/dashboard?view=trashed",
            "/conferences",
        ]);
        expect(dashboardViewHref("all")).toBe("/dashboard");
    });
});
