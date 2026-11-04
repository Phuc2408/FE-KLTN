import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPageItems, paginate, Pagination } from "./Pagination";

describe("paginate", () => {
    const items = Array.from({ length: 25 }, (_, index) => index + 1);

    it("cuts out the requested page", () => {
        expect(paginate(items, 2, 10)).toEqual({
            currentPage: 2,
            pageCount: 3,
            pageItems: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
        });
    });

    it("keeps the short last page", () => {
        expect(paginate(items, 3, 10).pageItems).toEqual([21, 22, 23, 24, 25]);
    });

    it("falls back to the last page that still exists", () => {
        const { currentPage, pageItems } = paginate(items, 9, 10);

        expect(currentPage).toBe(3);
        expect(pageItems).toHaveLength(5);
    });

    it("counts an empty list as one page", () => {
        expect(paginate([], 1, 10)).toEqual({ currentPage: 1, pageCount: 1, pageItems: [] });
    });

    it("does not spill onto a second page at exactly the limit", () => {
        expect(paginate(items.slice(0, 10), 1, 10).pageCount).toBe(1);
        expect(paginate(items.slice(0, 11), 1, 10).pageCount).toBe(2);
    });
});

describe("getPageItems", () => {
    it("lists every page while they fit", () => {
        expect(getPageItems(1, 1)).toEqual([1]);
        expect(getPageItems(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    });

    it("collapses the far end near the start", () => {
        expect(getPageItems(1, 12)).toEqual([1, 2, 3, 4, 5, "gap-end", 12]);
        expect(getPageItems(4, 12)).toEqual([1, 2, 3, 4, 5, "gap-end", 12]);
    });

    it("collapses both sides in the middle", () => {
        expect(getPageItems(5, 12)).toEqual([1, "gap-start", 4, 5, 6, "gap-end", 12]);
        expect(getPageItems(8, 12)).toEqual([1, "gap-start", 7, 8, 9, "gap-end", 12]);
    });

    it("collapses the near end close to the last page", () => {
        expect(getPageItems(9, 12)).toEqual([1, "gap-start", 8, 9, 10, 11, 12]);
        expect(getPageItems(12, 12)).toEqual([1, "gap-start", 8, 9, 10, 11, 12]);
    });

    it("always fills the same number of slots in a long list, so the buttons do not shift", () => {
        for (let page = 1; page <= 40; page++) {
            expect(getPageItems(page, 40)).toHaveLength(7);
        }
    });
});

describe("Pagination", () => {
    let container: HTMLDivElement;
    let root: Root;

    const renderPagination = (page: number, pageCount: number, onPageChange = vi.fn()) =>
        act(async () => root.render(createElement(Pagination, { page, pageCount, onPageChange })));

    const button = (label: string) => container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);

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

    it("shows a lone circle with no arrows when everything fits on one page", async () => {
        await renderPagination(1, 1);

        expect([...container.querySelectorAll("button")].map((item) => item.textContent)).toEqual(["1"]);
        expect(button("Trang 1")?.getAttribute("aria-current")).toBe("page");
    });

    it("switches the current page instantly, with no colour transition", async () => {
        await renderPagination(2, 3);

        for (const item of container.querySelectorAll("button")) {
            expect(item.className).not.toContain("transition");
        }
    });

    it("marks only the current page", async () => {
        await renderPagination(2, 3);

        expect(button("Trang 2")?.getAttribute("aria-current")).toBe("page");
        expect(button("Trang 1")?.hasAttribute("aria-current")).toBe(false);
        expect(button("Trang 3")?.hasAttribute("aria-current")).toBe(false);
    });

    it("reports the page for a number and for each arrow", async () => {
        const onPageChange = vi.fn();
        await renderPagination(2, 3, onPageChange);

        await act(async () => button("Trang 3")?.click());
        await act(async () => button("Trang trước")?.click());
        await act(async () => button("Trang sau")?.click());

        expect(onPageChange.mock.calls.map(([page]) => page)).toEqual([3, 1, 3]);
    });

    it("keeps the arrow focusable but inert at each end of the list", async () => {
        const onPageChange = vi.fn();
        await renderPagination(1, 3, onPageChange);

        const previous = button("Trang trước");
        await act(async () => previous?.click());

        expect(previous?.getAttribute("aria-disabled")).toBe("true");
        expect(previous?.disabled).toBe(false);
        expect(button("Trang sau")?.getAttribute("aria-disabled")).toBe("false");
        expect(onPageChange).not.toHaveBeenCalled();
    });

    it("hides the collapsed pages from screen readers", async () => {
        await renderPagination(5, 12);

        expect(container.querySelectorAll('span[aria-hidden="true"]')).toHaveLength(2);
    });
});
