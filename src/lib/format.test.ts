import { describe, expect, it } from "vitest";
import { normalizeForSearch } from "./format";

describe("normalizeForSearch", () => {
    it("drops Vietnamese accents and case", () => {
        expect(normalizeForSearch("Hội Nghị Quốc Tế")).toBe("hoi nghi quoc te");
    });

    it("turns both forms of đ into d, which accent stripping alone misses", () => {
        expect(normalizeForSearch("Đại học Đà Nẵng đẹp")).toBe("dai hoc da nang dep");
    });

    it("treats precomposed and combining accents the same", () => {
        expect(normalizeForSearch("Hội".normalize("NFC"))).toBe(normalizeForSearch("Hội".normalize("NFD")));
    });

    it("trims surrounding spaces, so a stray space does not lose every result", () => {
        expect(normalizeForSearch("  RIVF 2026  ")).toBe("rivf 2026");
    });
});
