import { act, createElement, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePersistentFlag } from "./usePersistentFlag";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("usePersistentFlag", () => {
    let container: HTMLDivElement;
    let root: Root;
    let current: readonly [boolean, (next: boolean | ((value: boolean) => boolean)) => void];

    function Probe({ fallback, report }: { fallback: boolean; report: (flag: typeof current) => void }) {
        const flag = usePersistentFlag("test-flag", fallback);
        useEffect(() => report(flag));
        return null;
    }

    const render = async (fallback = false) => {
        await act(async () => root.render(createElement(Probe, { fallback, report: (flag) => { current = flag; } })));
    };

    beforeEach(() => {
        localStorage.clear();
        container = document.createElement("div");
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
    });

    it("starts from the fallback and remembers a toggle", async () => {
        await render(true);
        expect(current[0]).toBe(true);

        await act(async () => current[1]((value) => !value));
        expect(current[0]).toBe(false);
        expect(localStorage.getItem("test-flag")).toBe("false");
    });

    it("reads what an earlier visit stored", async () => {
        localStorage.setItem("test-flag", "true");
        await render(false);
        expect(current[0]).toBe(true);
    });

    it("still toggles when the browser refuses storage", async () => {
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
        await render(false);

        await act(async () => current[1](true));
        expect(current[0]).toBe(true);
    });
});
