import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TablePagination } from "./TablePagination";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("TablePagination", () => {
    let container: HTMLDivElement;
    let root: Root;
    let onPageChange: ReturnType<typeof vi.fn<(page: number) => void>>;
    let onPageSizeChange: ReturnType<typeof vi.fn<(size: number) => void>>;

    const render = (page: number, pageCount: number) =>
        act(async () => root.render(createElement(TablePagination, {
            page,
            pageCount,
            onPageChange,
            pageSize: 10,
            onPageSizeChange,
            summary: "Showing 11–20 of 45 accounts",
        })));
    const button = (label: string) => container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
    const pageBox = () => container.querySelector<HTMLInputElement>('input[aria-label^="Page number"]')!;
    const type = async (value: string, key = "Enter") => {
        const box = pageBox();
        box.value = value;
        await act(async () => box.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
    };

    beforeEach(() => {
        container = document.createElement("div");
        document.body.append(container);
        root = createRoot(container);
        onPageChange = vi.fn<(page: number) => void>();
        onPageSizeChange = vi.fn<(size: number) => void>();
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    it("lays out what is showing, rows per page, the page box and Previous / pages / Next", async () => {
        await render(2, 5);

        expect(container.textContent).toContain("Showing 11–20 of 45 accounts");
        expect(container.textContent).toContain("Rows per page");
        expect(pageBox().value).toBe("2");
        expect(container.textContent).toContain("/ 5");
        const nav = container.querySelector('nav[aria-label="Pagination"]')!;
        expect([...nav.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Previous", "1", "2", "3", "4", "5", "Next"]);
        expect(button("Page 2").getAttribute("aria-current")).toBe("page");
    });

    it("goes to a typed page on Enter, keeping it within the pages there are", async () => {
        await render(2, 5);
        await type("4");
        expect(onPageChange).toHaveBeenLastCalledWith(4);

        await type("99");
        expect(onPageChange).toHaveBeenLastCalledWith(5);
        expect(pageBox().value).toBe("5");
    });

    it("puts the current page back when the box holds no page", async () => {
        await render(2, 5);
        await type("abc");

        expect(onPageChange).not.toHaveBeenCalled();
        expect(pageBox().value).toBe("2");
    });

    it("keeps Previous and Next focusable but inert at the ends", async () => {
        await render(1, 1);

        expect(button("Previous page").getAttribute("aria-disabled")).toBe("true");
        expect(button("Next page").getAttribute("aria-disabled")).toBe("true");
        await act(async () => button("Next page").click());
        expect(onPageChange).not.toHaveBeenCalled();
        expect(container.textContent).toContain("/ 1");
    });

    it("changes the rows per page from its dropdown", async () => {
        await render(1, 5);
        await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label^="Rows per page"]')!.click());
        await act(async () => [...document.querySelectorAll<HTMLElement>("[role=option]")].find((o) => o.textContent === "20")!.click());

        expect(onPageSizeChange).toHaveBeenCalledWith(20);
    });
});
