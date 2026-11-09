import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthTemplate from "./template";

describe("AuthTemplate", () => {
    beforeEach(() => {
        vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    });

    afterEach(() => {
        document.body.replaceChildren();
        vi.unstubAllGlobals();
    });

    it("leaves the scroll behaviour to CSS so arriving on an auth page glides to the top", async () => {
        const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
        const container = document.createElement("div");
        document.body.appendChild(container);
        const root = createRoot(container);

        await act(async () => root.render(createElement(AuthTemplate, null, "form")));

        expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0 });
        expect(container.textContent).toBe("form");

        await act(async () => root.unmount());
    });
});
