import { describe, expect, it } from "vitest";
import { normalizeForSearch, pdfFileName, zipFileName } from "./format";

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

describe("pdfFileName", () => {
    it("names the PDF after the project title as shown", () => {
        expect(pdfFileName("Tài liệu chưa đặt tên")).toBe("Tài liệu chưa đặt tên.pdf");
    });

    it("drops characters Windows refuses in a file name", () => {
        expect(pdfFileName('Báo cáo: tuần 3/4 "bản nháp"?')).toBe("Báo cáo tuần 3 4 bản nháp.pdf");
        expect(pdfFileName("Luận văn v2...")).toBe("Luận văn v2.pdf");
    });

    it("falls back to a plain name when nothing usable is left", () => {
        expect(pdfFileName("")).toBe("document.pdf");
        expect(pdfFileName(" ?*: ")).toBe("document.pdf");
        expect(pdfFileName(undefined)).toBe("document.pdf");
    });

    it("names a project's ZIP the same way", () => {
        expect(zipFileName("Luận văn: bản 2")).toBe("Luận văn bản 2.zip");
        expect(zipFileName("")).toBe("project.zip");
    });
});
