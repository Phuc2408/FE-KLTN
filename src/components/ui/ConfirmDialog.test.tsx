import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KeyRound } from "lucide-react";
import { useConfirmDialog } from "./ConfirmDialog";

describe("useConfirmDialog", () => {
    let container: HTMLDivElement;
    let root: Root;
    let answers: boolean[];

    function Harness() {
        const { confirm, confirmDialog } = useConfirmDialog();
        return createElement(
            "div",
            null,
            createElement(
                "button",
                {
                    "data-testid": "open",
                    onClick: () =>
                        void confirm({
                            title: "Delete conference?",
                            subject: "RIVF 2026",
                            description: "This cannot be undone.",
                            confirmLabel: "Delete conference",
                        }).then((answer) => answers.push(answer)),
                },
                "open"
            ),
            confirmDialog
        );
    }

    const dialog = () => document.querySelector('[role="alertdialog"]');
    const button = (label: string) =>
        [...(dialog()?.querySelectorAll("button") ?? [])].find((item) => item.textContent === label) ?? null;
    const opener = () => container.querySelector<HTMLButtonElement>('[data-testid="open"]');

    const openDialog = async () => {
        opener()?.focus();
        await act(async () => opener()?.click());
    };
    const click = (element: HTMLElement | null) => act(async () => element?.click());
    const press = (key: string) =>
        act(async () => {
            document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
        });

    beforeEach(async () => {
        vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
        answers = [];
        container = document.createElement("div");
        document.body.appendChild(container);
        root = createRoot(container);
        await act(async () => root.render(createElement(Harness)));
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    it("shows nothing until asked", () => {
        expect(dialog()).toBeNull();
    });

    it("shows the title, the subject and the description", async () => {
        await openDialog();

        expect(dialog()?.textContent).toContain("Delete conference?");
        expect(dialog()?.textContent).toContain("RIVF 2026");
        expect(dialog()?.textContent).toContain("This cannot be undone.");
    });

    it("renders outside the opener, so nothing around it can clip or cover it", async () => {
        await openDialog();

        expect(container.contains(dialog())).toBe(false);
        expect(dialog()?.getAttribute("aria-modal")).toBe("true");
    });

    it("answers yes from the confirm button, and closes", async () => {
        await openDialog();

        await click(button("Delete conference"));

        expect(answers).toEqual([true]);
        expect(dialog()).toBeNull();
    });

    it("answers no from the cancel button, and closes", async () => {
        await openDialog();

        await click(button("Cancel"));

        expect(answers).toEqual([false]);
        expect(dialog()).toBeNull();
    });

    it("answers no on Escape, without letting it reach a dialog underneath", async () => {
        const reachedDocument = vi.fn();
        document.addEventListener("keydown", reachedDocument);
        await openDialog();

        await press("Escape");

        document.removeEventListener("keydown", reachedDocument);
        expect(answers).toEqual([false]);
        expect(reachedDocument).not.toHaveBeenCalled();
    });

    it("answers no when clicking the backdrop, but not when clicking inside", async () => {
        await openDialog();

        await act(async () => {
            dialog()?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        });
        expect(dialog()).not.toBeNull();

        await act(async () => {
            dialog()?.parentElement?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        });
        expect(answers).toEqual([false]);
    });

    it("starts on Cancel, so a stray Enter cannot delete anything", async () => {
        await openDialog();

        expect(document.activeElement).toBe(button("Cancel"));
    });

    it("keeps Tab inside the dialog", async () => {
        await openDialog();

        await press("Tab");
        expect(document.activeElement).toBe(button("Delete conference"));

        await press("Tab");
        expect(document.activeElement).toBe(button("Cancel"));
    });

    it("returns focus to what opened it, and unlocks the page", async () => {
        await openDialog();
        expect(document.body.style.overflow).toBe("hidden");

        await press("Escape");

        expect(document.activeElement).toBe(opener());
        expect(document.body.style.overflow).toBe("");
    });
});

describe("useConfirmDialog for a step that deletes nothing", () => {
    it("shows the given icon and a primary button instead of the bin and the red one", async () => {
        vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
        const container = document.createElement("div");
        document.body.appendChild(container);
        const root = createRoot(container);
        function Harness() {
            const { confirm, confirmDialog } = useConfirmDialog();
            return createElement("div", null,
                createElement("button", { "data-testid": "open", onClick: () => void confirm({
                    title: "Send a password reset link?",
                    description: "We email a link.",
                    confirmLabel: "Send link",
                    tone: "default",
                    icon: KeyRound,
                }) }, "open"),
                confirmDialog);
        }
        await act(async () => root.render(createElement(Harness)));
        await act(async () => container.querySelector<HTMLButtonElement>('[data-testid="open"]')!.click());

        const dialog = document.querySelector('[role="alertdialog"]')!;
        const send = [...dialog.querySelectorAll("button")].find((button) => button.textContent === "Send link")!;
        expect(send.className).toContain("bg-brand");
        expect(send.className).not.toContain("bg-danger");
        expect(dialog.querySelector(".lucide-key-round")).not.toBeNull();
        expect(dialog.querySelector(".lucide-trash-2")).toBeNull();

        await act(async () => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });
});
