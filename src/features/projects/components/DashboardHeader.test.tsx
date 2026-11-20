import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { IUser } from "@/types/base.type";
import { DashboardHeader, DashboardHeading } from "./DashboardHeader";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock("next/link", async () => {
    const { createElement: h } = await import("react");
    return { default: (props: Record<string, unknown>) => h("a", props) };
});
vi.mock("@/features/conferences/components/NotificationBell", () => ({ NotificationBell: () => null }));

const account = (role: IUser["role"]): IUser => ({
    id: "1",
    first_name: "Minh",
    last_name: "Nguyen",
    email: "minh@example.com",
    role,
});

describe("DashboardHeader account button", () => {
    let container: HTMLDivElement;
    let root: Root;

    const renderHeader = (user: IUser | null) =>
        act(async () =>
            root.render(
                createElement(DashboardHeader, {
                    user,
                    onSignOut: () => {},
                    onCreateProject: () => {},
                    onImportZip: () => {},
                    creating: false,
                })
            )
        );

    /** The text lines beside the avatar, top to bottom. */
    const accountLines = () =>
        [...container.querySelectorAll('button[aria-haspopup="menu"] span > span')];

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

    it("puts the role under the account name, in muted text", async () => {
        await renderHeader(account("user"));

        const [name, role] = accountLines();

        expect(name.textContent).toBe("Minh Nguyen");
        expect(role.textContent).toBe("User");
        expect(role.className).toContain("text-ink-muted");
    });

    it("labels an administrator's role", async () => {
        await renderHeader(account("admin"));

        expect(accountLines()[1].textContent).toBe("Admin");
    });

    it("leaves the role out until the account has loaded", async () => {
        await renderHeader(null);

        expect(accountLines().map((line) => line.textContent)).toEqual(["Account"]);
    });
});

describe("DashboardHeading", () => {
    let container: HTMLDivElement;
    let root: Root;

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

    it("puts the page title and the search in the content, not the header bar", async () => {
        const onQueryChange = vi.fn();
        await act(async () =>
            root.render(
                createElement(DashboardHeading, {
                    title: "Shared with you",
                    query: "",
                    onQueryChange,
                    searchPlaceholder: "Search projects shared with you…",
                    activeView: "shared",
                    onViewChange: () => {},
                })
            )
        );

        expect(container.querySelector("h1")?.textContent).toBe("Shared with you");
        expect(container.querySelector("header")).toBeNull();
        const search = container.querySelector<HTMLInputElement>('input[aria-label="Search projects"]')!;
        expect(search.placeholder).toBe("Search projects shared with you…");
        expect(container.querySelector('[aria-current="page"]')?.textContent).toContain("Shared");
    });
});
