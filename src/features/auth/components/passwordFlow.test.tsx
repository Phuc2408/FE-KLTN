import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/stores/useAuthStore";
import { AccountMenu } from "./AccountMenu";
import { LocalAccountPanel } from "./LocalAccountPanel";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("next/link", async () => {
    const { createElement: h } = await import("react");
    return { default: (props: Record<string, unknown>) => h("a", props) };
});
vi.mock("../services/ftisu.service", () => ({
    ftisuService: { config: vi.fn(() => Promise.resolve({ enabled: false })), link: vi.fn() },
}));
vi.mock("../services/auth.service", () => ({ authService: { changePassword: vi.fn(), logout: vi.fn() } }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("changing a password one remembers", () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        container = document.createElement("div");
        document.body.append(container);
        root = createRoot(container);
        useAuthStore.setState({ user: { id: "u1", first_name: "Minh", last_name: "Nguyen", email: "minh@example.com", role: "user" } });
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        useAuthStore.setState({ user: null });
        window.history.replaceState(null, "", "/");
    });

    it("keeps the profile's password card compact, with the email reset only for a forgotten password", async () => {
        await act(async () => root.render(createElement(LocalAccountPanel, { email: "minh@example.com" })));

        const card = container.querySelector("section#password")!;
        expect(card.querySelector("h2")?.textContent).toContain("Password");
        // The new password and its confirmation share a row under the current one.
        expect(card.querySelector("input[name=new_password]")?.closest(".sm\\:col-start-1")).not.toBeNull();
        const forgot = card.querySelector<HTMLAnchorElement>('a[href="/auth/forgot-password"]');
        expect(forgot?.textContent).toBe("Forgot your current password?");
    });

    it("opens the password card from the account menu instead of the email reset", async () => {
        await act(async () => root.render(createElement("div", null,
            createElement(AccountMenu),
            createElement(LocalAccountPanel, { email: "minh@example.com" }),
        )));
        window.history.replaceState(null, "", "/profile");
        await act(async () => container.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!.click());

        const link = container.querySelector<HTMLAnchorElement>('a[href="/profile#password"]')!;
        expect(link.textContent).toContain("Change password");
        expect(container.querySelector('[role="menu"] a[href="/auth/forgot-password"]')).toBeNull();

        const click = new MouseEvent("click", { bubbles: true, cancelable: true });
        await act(async () => link.dispatchEvent(click));
        // Already on the profile: the card opens in place, with the cursor in the current password.
        expect(click.defaultPrevented).toBe(true);
        expect(document.activeElement?.getAttribute("name")).toBe("current_password");
        expect(container.querySelector('[role="menu"]')).toBeNull();
    });
});
