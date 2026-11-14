import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PasswordToggle } from "./PasswordToggle";

describe("PasswordToggle", () => {
    let container: HTMLDivElement;
    let root: Root;

    const renderToggle = (visible: boolean, onToggle = () => {}) =>
        act(async () => root.render(createElement(PasswordToggle, { visible, onToggle })));

    const iconClasses = (name: "eye" | "eye-off") =>
        container.querySelector(`svg.lucide-${name}`)?.getAttribute("class") ?? "";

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

    it("shows a crossed-out eye and offers to show the password while it is hidden", async () => {
        await renderToggle(false);

        expect(iconClasses("eye-off")).toContain("opacity-100");
        expect(iconClasses("eye")).toContain("opacity-0");
        expect(container.querySelector("button")?.getAttribute("aria-label")).toBe("Show password");
    });

    it("shows an open eye and offers to hide the password while it is visible", async () => {
        await renderToggle(true);

        expect(iconClasses("eye")).toContain("opacity-100");
        expect(iconClasses("eye-off")).toContain("opacity-0");
        expect(container.querySelector("button")?.getAttribute("aria-label")).toBe("Hide password");
    });

    it("names its field so several toggles in one form can be told apart", async () => {
        await act(async () =>
            root.render(
                createElement(PasswordToggle, {
                    visible: false,
                    onToggle: () => {},
                    fieldName: "confirm password",
                })
            )
        );

        expect(container.querySelector("button")?.getAttribute("aria-label")).toBe("Show confirm password");
    });

    it("does not submit the surrounding form and reports the click", async () => {
        const onToggle = vi.fn();
        await renderToggle(false, onToggle);
        const button = container.querySelector("button");

        await act(async () => button?.click());

        expect(button?.getAttribute("type")).toBe("button");
        expect(onToggle).toHaveBeenCalledOnce();
    });
});
