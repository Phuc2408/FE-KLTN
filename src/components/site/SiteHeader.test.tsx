import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SiteHeader } from "./SiteHeader";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("next/link", async () => {
    const { createElement: h } = await import("react");
    return {
        default: ({ scroll, ...props }: Record<string, unknown>) =>
            h("a", { ...props, "data-scroll": String(scroll) }),
    };
});

describe("SiteHeader landing navigation", () => {
    let container: HTMLDivElement;
    let root: Root;

    const addSection = (id: string, top: number) => {
        const section = document.createElement("section");
        section.id = id;
        section.getBoundingClientRect = () => ({ top }) as DOMRect;
        section.scrollIntoView = vi.fn();
        document.body.appendChild(section);
        return section;
    };

    const renderHeader = () => act(async () => root.render(createElement(SiteHeader)));

    const navLink = (label: string) => {
        const link = [...container.querySelectorAll("a")].find((a) => a.textContent === label);
        if (!link) throw new Error(`No nav link labelled ${label}`);
        return link;
    };

    const highlighted = () => container.querySelector('a[aria-current="page"]')?.textContent;

    /** Clicks like a browser would and reports whether the link's default action was cancelled. */
    const click = async (link: Element, init: MouseEventInit = {}) => {
        let notCancelled = true;
        await act(async () => {
            notCancelled = link.dispatchEvent(
                new MouseEvent("click", { bubbles: true, cancelable: true, ...init })
            );
        });
        return !notCancelled;
    };

    beforeEach(() => {
        vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
        vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
            callback(0);
            return 0;
        });
        window.history.replaceState(null, "", "/");
        // jsdom reports a zero-height page, which would read as "scrolled to the bottom".
        Object.defineProperty(document.documentElement, "scrollHeight", {
            configurable: true,
            value: 5000,
        });
        container = document.createElement("div");
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        document.body.replaceChildren();
        Reflect.deleteProperty(document.documentElement, "scrollHeight");
        vi.unstubAllGlobals();
    });

    it("highlights a section that stops a fraction short of the header line at a fractional display scale", async () => {
        addSection("editor", -700);
        addSection("research-tools", 96.26);
        addSection("how-it-works", 800);

        await renderHeader();

        expect(highlighted()).toBe("Research tools");
    });

    it("does not highlight a section still clearly below the header line", async () => {
        addSection("editor", -700);
        addSection("research-tools", 120);
        addSection("how-it-works", 800);

        await renderHeader();

        expect(highlighted()).toBe("Editor");
    });

    it("scrolls back to the section when its link is clicked again", async () => {
        const editor = addSection("editor", -400);
        window.history.replaceState(null, "", "/#editor");
        await renderHeader();

        const cancelled = await click(navLink("Editor"));

        expect(cancelled).toBe(true);
        expect(editor.scrollIntoView).toHaveBeenCalledOnce();
    });

    it("scrolls to the top when Overview or the logo is clicked on the landing page", async () => {
        const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
        await renderHeader();
        const logo = container.querySelector('a[aria-label^="LaTeX Studio"]');
        if (!logo) throw new Error("Logo link not found");

        expect(await click(navLink("Overview"))).toBe(true);
        expect(await click(logo)).toBe(true);

        expect(scrollTo).toHaveBeenCalledTimes(2);
        expect(scrollTo).toHaveBeenCalledWith({ top: 0 });
    });

    it("leaves a link to a different section to the router", async () => {
        const editor = addSection("editor", 96);
        const tools = addSection("research-tools", 800);
        window.history.replaceState(null, "", "/#editor");
        await renderHeader();

        const cancelled = await click(navLink("Research tools"));

        expect(cancelled).toBe(false);
        expect(editor.scrollIntoView).not.toHaveBeenCalled();
        expect(tools.scrollIntoView).not.toHaveBeenCalled();
    });

    it.each(["scrollend", "wheel"])("holds the highlight on the clicked entry until %s", async (eventType) => {
        addSection("editor", 96);
        addSection("research-tools", 800);
        addSection("how-it-works", 1400);
        await renderHeader();
        expect(highlighted()).toBe("Editor");

        await click(navLink("How it works"));
        expect(highlighted()).toBe("How it works");

        await act(async () => {
            window.dispatchEvent(new Event(eventType));
        });
        expect(highlighted()).toBe("Editor");
    });

    it("holds the highlight on Overview while gliding back to the top", async () => {
        vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
        addSection("editor", 96);
        await renderHeader();
        expect(highlighted()).toBe("Editor");

        await click(navLink("Overview"));

        expect(highlighted()).toBe("Overview");
    });

    it("does not move the highlight for a click that opens a new tab", async () => {
        addSection("editor", 96);
        addSection("how-it-works", 1400);
        await renderHeader();

        await click(navLink("How it works"), { ctrlKey: true });

        expect(highlighted()).toBe("Editor");
    });

    it("stops Next jumping to the top on auth links, so the auth page can glide there", async () => {
        await renderHeader();

        const links = [...container.querySelectorAll('a[href^="/auth/"]')];

        expect(links.map((link) => link.getAttribute("href"))).toEqual(["/auth/login", "/auth/register"]);
        expect(links.every((link) => link.getAttribute("data-scroll") === "false")).toBe(true);
    });

    it("keeps modified clicks for the browser so they can open a new tab", async () => {
        const editor = addSection("editor", -400);
        window.history.replaceState(null, "", "/#editor");
        await renderHeader();

        const cancelled = await click(navLink("Editor"), { ctrlKey: true });

        expect(cancelled).toBe(false);
        expect(editor.scrollIntoView).not.toHaveBeenCalled();
    });
});
