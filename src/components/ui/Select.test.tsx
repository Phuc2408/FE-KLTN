import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Select } from "./Select";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const OPTIONS = [
    { value: "all", label: "All statuses" },
    { value: "active", label: "Active" },
    { value: "banned", label: "Banned" },
];

describe("Select", () => {
    let container: HTMLDivElement;
    let root: Root;
    let onChange: ReturnType<typeof vi.fn<(value: string) => void>>;

    const render = async (value = "all", extra: Partial<Parameters<typeof Select<string>>[0]> = {}) => {
        await act(async () => root.render(createElement(Select<string>, { value, onChange, options: OPTIONS, label: "Filter by status", ...extra })));
    };
    const trigger = () => container.querySelector<HTMLButtonElement>("button[aria-haspopup=listbox]")!;
    // The open list lives in the document body, outside the control, so no dialog or scroller clips it.
    const listbox = () => document.querySelector<HTMLElement>("[role=listbox]");
    const options = () => [...document.querySelectorAll<HTMLElement>("[role=option]")];
    const key = async (target: Element, keyName: string) => {
        await act(async () => target.dispatchEvent(new KeyboardEvent("keydown", { key: keyName, bubbles: true })));
    };

    beforeEach(() => {
        container = document.createElement("div");
        document.body.append(container);
        root = createRoot(container);
        onChange = vi.fn<(value: string) => void>();
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    it("shows the chosen option and names the control for screen readers", async () => {
        await render("active");

        expect(trigger().textContent).toBe("Active");
        expect(trigger().getAttribute("aria-label")).toBe("Filter by status: Active");
        expect(trigger().getAttribute("aria-expanded")).toBe("false");
        expect(listbox()).toBeNull();
    });

    it("opens on click, marks the chosen option and picks another", async () => {
        await render("active");
        await act(async () => trigger().click());

        expect(trigger().getAttribute("aria-expanded")).toBe("true");
        expect(options().map((option) => option.getAttribute("aria-selected"))).toEqual(["false", "true", "false"]);
        await act(async () => options()[2].click());

        expect(onChange).toHaveBeenCalledWith("banned");
        expect(listbox()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it("works from the keyboard like a native select", async () => {
        await render("all");
        trigger().focus();
        await key(trigger(), "ArrowDown");

        expect(document.activeElement).toBe(listbox());
        await key(listbox()!, "ArrowDown");
        await key(listbox()!, "ArrowDown");
        await key(listbox()!, "ArrowDown");
        expect(listbox()!.getAttribute("aria-activedescendant")).toBe(options()[2].id);
        await key(listbox()!, "Enter");

        expect(onChange).toHaveBeenCalledWith("banned");
    });

    it("closes on Escape or a click outside without changing the value", async () => {
        await render("all");
        await act(async () => trigger().click());
        await key(listbox()!, "Escape");
        expect(listbox()).toBeNull();

        await act(async () => trigger().click());
        await act(async () => document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })));
        expect(listbox()).toBeNull();
        expect(onChange).not.toHaveBeenCalled();
    });

    it("opens its list in the document body, above dialogs", async () => {
        await render("all");
        await act(async () => trigger().click());

        expect(container.contains(listbox())).toBe(false);
        expect(listbox()!.parentElement).toBe(document.body);
        expect(listbox()!.className).toContain("z-[var(--z-popover)]");
    });

    it("keeps Escape from reaching a dialog that closes on it", async () => {
        const dialogEscape = vi.fn();
        document.addEventListener("keydown", dialogEscape);
        await render("all");
        await act(async () => trigger().click());
        await key(listbox()!, "Escape");
        document.removeEventListener("keydown", dialogEscape);

        expect(listbox()).toBeNull();
        expect(dialogEscape).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(trigger());
    });

    it("moves to the option that starts with a typed letter", async () => {
        await render("all");
        await act(async () => trigger().click());
        await key(listbox()!, "b");
        await key(listbox()!, "Enter");

        expect(onChange).toHaveBeenCalledWith("banned");
    });

    it("shows a placeholder until an option is chosen, and submits the value with its form", async () => {
        await render("", { placeholder: "Choose a status", name: "status" });

        expect(trigger().textContent).toBe("Choose a status");
        expect(trigger().getAttribute("aria-label")).toBe("Filter by status: Choose a status");
        await render("active", { placeholder: "Choose a status", name: "status" });
        expect(container.querySelector<HTMLInputElement>("input[type=hidden][name=status]")?.value).toBe("active");
    });
});
