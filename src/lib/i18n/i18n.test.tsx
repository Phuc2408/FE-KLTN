import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { I18nProvider, useT } from "./I18nProvider";
import { translate } from "./translate";
import { vi as vietnamese } from "./vi";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Every message the source names: the first string given to t(), rich(), msg() or et(). */
function sourceMessages() {
    const found = new Map<string, string>();
    const walk = (dir: string) => {
        for (const name of fs.readdirSync(dir)) {
            const full = path.join(dir, name);
            if (fs.statSync(full).isDirectory()) walk(full);
            else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !full.includes(`${path.sep}i18n${path.sep}`)) {
                const source = ts.createSourceFile(full, fs.readFileSync(full, "utf8"), ts.ScriptTarget.Latest, true, name.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
                const visit = (node: ts.Node) => {
                    if (ts.isCallExpression(node) && /^(t|rich|msg|et)$/.test(node.expression.getText())) {
                        const where = `${path.relative(process.cwd(), full)}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
                        // t(count === 1 ? "one" : "many") names both messages.
                        const literals = (e?: ts.Expression): string[] => !e ? []
                            : ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e) ? [e.text]
                            : ts.isConditionalExpression(e) ? [...literals(e.whenTrue), ...literals(e.whenFalse)]
                            : ts.isParenthesizedExpression(e) ? literals(e.expression) : [];
                        for (const text of literals(node.arguments[0])) found.set(text, where);
                    }
                    ts.forEachChild(node, visit);
                };
                visit(source);
            }
        }
    };
    walk(path.join(process.cwd(), "src"));
    return found;
}

const placeholders = (text: string) => (text.match(/\{\w+\}|<\/?\w+>/g) ?? []).sort();

describe("translations", () => {
    it("has Vietnamese for every message in the interface, with the same placeholders and tags", () => {
        const missing: string[] = [];
        const mismatched: string[] = [];
        for (const [text, where] of sourceMessages()) {
            if (!(text in vietnamese)) missing.push(`${where}  ${JSON.stringify(text)}`);
            else if (placeholders(text).join() !== placeholders(vietnamese[text]).join()) mismatched.push(`${where}  ${JSON.stringify(text)}`);
        }
        expect(missing).toEqual([]);
        expect(mismatched).toEqual([]);
    // It parses every source file, which can outlast the default 5 s on a busy machine.
    }, 30_000);

    it("fills placeholders, falls back to English and leaves translated text alone", () => {
        expect(translate("en", "Deadline: {date} · {days} days left", { date: "09/12/2026", days: 20 })).toBe("Deadline: 09/12/2026 · 20 days left");
        expect(translate("vi", "Deadline: {date} · {days} days left", { date: "09/12/2026", days: 20 })).toBe("Hạn nộp: 09/12/2026 · còn 20 ngày");
        expect(translate("vi", "Not a message anyone wrote")).toBe("Not a message anyone wrote");
        expect(translate("vi", translate("vi", "Save changes"))).toBe("Lưu thay đổi");
    });
});

describe("switching the interface language", () => {
    function Probe() {
        const { t, rich } = useT();
        return createElement("div", null,
            createElement("p", { id: "plain" }, t("Save changes")),
            createElement("p", { id: "rich" }, rich("Sign in as <b>{email}</b> to respond.", { b: (chunk) => createElement("strong", null, chunk) }, { email: "minh@example.com" })),
            createElement(LanguageSwitcher));
    }

    it("re-renders in the chosen language, remembers it and refreshes the server-rendered parts", async () => {
        const container = document.createElement("div");
        document.body.append(container);
        const root = createRoot(container);
        await act(async () => root.render(createElement(I18nProvider, { initialLocale: "en" }, createElement(Probe))));

        expect(container.querySelector("#plain")?.textContent).toBe("Save changes");
        expect(container.querySelector("#rich strong")?.textContent).toBe("minh@example.com");
        const vietnameseButton = container.querySelector<HTMLButtonElement>('[role="radio"][lang="vi"]')!;
        expect(vietnameseButton.getAttribute("aria-checked")).toBe("false");

        await act(async () => vietnameseButton.click());

        expect(container.querySelector("#plain")?.textContent).toBe("Lưu thay đổi");
        expect(container.querySelector("#rich")?.textContent).toBe("Đăng nhập bằng minh@example.com để phản hồi.");
        expect(vietnameseButton.getAttribute("aria-checked")).toBe("true");
        expect(document.cookie).toContain("locale=vi");
        expect(document.documentElement.lang).toBe("vi");
        expect(refresh).toHaveBeenCalled();

        act(() => root.unmount());
        container.remove();
    });
});
