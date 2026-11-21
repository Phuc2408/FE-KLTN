import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminService } from "../services/admin.service";
import type { AdminUser } from "../types/admin.type";
import { ACCOUNTS_PER_PAGE, AdminDashboard } from "./AdminDashboard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../services/admin.service", () => ({
    adminService: { getStats: vi.fn(), getUsers: vi.fn(), getAuditLogs: vi.fn(), requestPasswordReset: vi.fn() },
}));

const user = (index: number, status: AdminUser["status"] = "active"): AdminUser => ({
    id: `u${index}`,
    firstName: "User",
    lastName: String(index),
    email: `user${index}@example.com`,
    role: "user",
    status,
    createdAt: "2026-01-01T00:00:00Z",
});

describe("AdminDashboard accounts", () => {
    let container: HTMLDivElement;
    let root: Root;

    const rows = () => [...container.querySelectorAll("tbody tr")];
    const footer = () => container.textContent ?? "";
    const pageButton = (label: string) => container.querySelector<HTMLButtonElement>(`nav[aria-label="Pagination"] button[aria-label="${label}"]`)!;

    beforeEach(async () => {
        const users = [...Array.from({ length: 21 }, (_, index) => user(index + 1)), user(22, "banned"), user(23, "banned")];
        vi.mocked(adminService.getStats).mockResolvedValue({ totalUsers: 23, activeUsers: 21, bannedUsers: 2, administrators: 0 });
        vi.mocked(adminService.getUsers).mockResolvedValue({ users });
        vi.mocked(adminService.getAuditLogs).mockResolvedValue({ logs: [] });
        container = document.createElement("div");
        document.body.append(container);
        root = createRoot(container);
        await act(async () => root.render(createElement(AdminDashboard)));
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    it("has no “Admin console” eyebrow above the title", () => {
        expect(container.querySelector("h1")?.textContent).toBe("Account management");
        expect(footer()).not.toContain("Admin console");
    });

    it(`shows ${ACCOUNTS_PER_PAGE} accounts a page`, async () => {
        expect(rows()).toHaveLength(ACCOUNTS_PER_PAGE);
        expect(footer()).toContain("Showing 1–10 of 23 accounts");

        await act(async () => pageButton("Page 3").click());
        expect(rows()).toHaveLength(3);
        expect(footer()).toContain("Showing 21–23 of 23 accounts");
    });

    it("goes back to the first page when a filter changes", async () => {
        await act(async () => pageButton("Page 3").click());
        const status = container.querySelector<HTMLButtonElement>('button[aria-label^="Filter by status"]')!;
        await act(async () => status.click());
        await act(async () => [...document.querySelectorAll<HTMLElement>("[role=option]")].find((option) => option.textContent === "Banned")!.click());

        expect(rows()).toHaveLength(2);
        expect(footer()).toContain("Showing 1–2 of 2 (23 in total) accounts");
    });

    it("shows only the message, without column names, when no account matches", async () => {
        const search = container.querySelector<HTMLInputElement>("input[type=search]")!;
        const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
        await act(async () => {
            setValue.call(search, "nobody at all");
            search.dispatchEvent(new Event("input", { bubbles: true }));
        });

        expect(container.querySelector("table")).toBeNull();
        expect(container.querySelector("[aria-hidden].bg-band.border-b")?.textContent?.trim()).toBe("");
        expect(container.textContent).toContain("No accounts match");
        expect(container.textContent).not.toContain("Last sign-in");
    });

    it("asks before emailing a password reset in the app's own dialog, not the browser's", async () => {
        const browserConfirm = vi.spyOn(window, "confirm");
        vi.mocked(adminService.requestPasswordReset).mockResolvedValue({ sentTo: "user1@example.com" } as Awaited<ReturnType<typeof adminService.requestPasswordReset>>);
        await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="Send a password reset to user1@example.com"]')!.click());

        const dialog = document.querySelector('[role="alertdialog"]')!;
        expect(dialog.textContent).toContain("Send a password reset link?");
        expect(dialog.textContent).toContain("user1@example.com");
        const send = [...dialog.querySelectorAll("button")].find((button) => button.textContent === "Send link")!;
        expect(send.className).toContain("bg-brand");
        await act(async () => send.click());

        expect(browserConfirm).not.toHaveBeenCalled();
        expect(adminService.requestPasswordReset).toHaveBeenCalledWith("u1");
        expect(container.textContent).toContain("Sent a reset link to user1@example.com");
        browserConfirm.mockRestore();
    });

    it("centres the column headings on one line", () => {
        const headings = [...container.querySelectorAll("thead th")];
        expect(headings.map((heading) => heading.textContent)).toEqual(["Account", "Role", "Status", "Last sign-in", "Actions"]);
        expect(headings.slice(1, 4).every((heading) => heading.classList.contains("text-center"))).toBe(true);
        expect(container.querySelector("thead tr")?.classList.contains("whitespace-nowrap")).toBe(true);
    });
});
