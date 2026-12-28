import { msg } from "@/lib/i18n";
import { latexErrorHint } from "./latexErrorHint";

export type LogSeverity = "error" | "warning" | "info";

export interface LatexLogEntry {
    id: number;
    severity: LogSeverity;
    /** Short headline, e.g. "Undefined control sequence". */
    message: string;
    /** The source TeX was reading when it stopped, e.g. `\section Introduction}`. */
    detail?: string;
    /** The command TeX had just read, without its backslash; the culprit when it is undefined. */
    command?: string;
    /** Plain-language advice on how to fix it. */
    hint?: string;
    /** 1-based source line, when the log reports one. */
    line?: number;
    /** Path as TeX saw it: relative to the project root for the author's own files. */
    file?: string;
    /** 0-based line of the raw log this entry starts on. */
    logLine: number;
}

/** TeX breaks log lines after this many bytes (`max_print_line`). */
const TEX_LINE_BYTES = 79;

/** `./main.tex:12: message`, which TeX prints under -file-line-error. */
const FILE_LINE_ERROR = /^(\S(?:[^:]|:(?=[\\/]))*\.\w+):(\d+):\s*(.*)$/;
const SOURCE_LINE = /^l\.(\d+) ?(.*)$/;
const WARNING = /^(?:LaTeX|(?:Package|Class) \S+)(?: \w+)? Warning:\s*(.+)$/;
const BOX = /^(Overfull|Underfull)\s+\\([hv])box\s*\(([^)]*)\)/;
/** Reports that TeX gave up, printed after the error that caused it. */
const GAVE_UP = /^(?:==> Fatal error occurred|Emergency stop)/;
const OPENED_FILE = /^\(((?:[A-Za-z]:)?[^\s(){}"<>]+\.[A-Za-z]\w*)/;

const encoder = new TextEncoder();
const trimMessage = (text: string) => text.trim().replace(/\.$/, "");
const normalizePath = (path: string) => path.replace(/\\/g, "/").replace(/^(?:\.\/)+/, "");

interface LogLine {
    text: string;
    /** Index in the raw log of the first physical line. */
    at: number;
}

/** Rejoins the lines TeX broke at a fixed width, which can split a message anywhere. */
const unwrapLines = (log: string): LogLine[] => {
    const raw = log.split(/\r?\n/);
    const lines: LogLine[] = [];

    for (let index = 0; index < raw.length; index += 1) {
        const at = index;
        let text = raw[index];
        while (
            encoder.encode(raw[index]).length === TEX_LINE_BYTES
            && raw[index + 1]
            && !raw[index + 1].startsWith("!")
            && !SOURCE_LINE.test(raw[index + 1])
            && !FILE_LINE_ERROR.test(raw[index + 1])
        ) {
            index += 1;
            text += raw[index];
        }
        lines.push({ text, at });
    }
    return lines;
};

/** Follows TeX's `(file … )` nesting; `null` marks a parenthesis that opened no file. */
const trackFiles = (stack: (string | null)[], text: string) => {
    for (let at = 0; at < text.length; at += 1) {
        if (text[at] === "(") {
            const opened = OPENED_FILE.exec(text.slice(at));
            stack.push(opened ? normalizePath(opened[1]) : null);
        } else if (text[at] === ")") {
            stack.pop();
        }
    }
};

/**
 * Turns a raw LaTeX log into structured entries, in log order.
 *
 * Errors come as `./main.tex:12: message` (the compile service passes
 * -file-line-error) or as a classic `! message`; both are usually followed by an
 * `l.<n>` line quoting the source.
 */
export const parseLatexLog = (log: string): LatexLogEntry[] => {
    if (!log?.trim()) {
        return [];
    }

    const lines = unwrapLines(log);
    const entries: LatexLogEntry[] = [];
    const seen = new Set<string>();
    const files: (string | null)[] = [];
    const currentFile = () => files.findLast((file) => file !== null) ?? undefined;

    const add = (entry: Omit<LatexLogEntry, "id">) => {
        const key = JSON.stringify([entry.severity, entry.message, entry.file, entry.line]);
        if (!seen.has(key)) {
            seen.add(key);
            entries.push({ id: entries.length + 1, ...entry });
        }
    };

    for (let index = 0; index < lines.length; index += 1) {
        const { text, at } = lines[index];

        const located = FILE_LINE_ERROR.exec(text);
        if (located || text.startsWith("!")) {
            let message = located ? located[3] : text.replace(/^!\s*/, "");

            if (GAVE_UP.test(message) && entries.some((entry) => entry.severity === "error")) {
                continue;
            }

            // Continuation lines are indented, or start with "(package)".
            while (/^(?:\s{2,}|\([\w.-]+\)\s{2,})\S/.test(lines[index + 1]?.text ?? "")) {
                index += 1;
                message += ` ${lines[index].text.replace(/^\([\w.-]+\)/, "").trim()}`;
            }

            // The quoted source sits below a help text of varying length.
            let source: RegExpExecArray | null = null;
            let command: string | undefined;
            for (let next = index + 1; next < Math.min(index + 16, lines.length); next += 1) {
                const candidate = lines[next].text;
                if (candidate.startsWith("!") || FILE_LINE_ERROR.test(candidate)) break;
                source = SOURCE_LINE.exec(candidate);
                if (source) {
                    command = /\\([A-Za-z]+)\s*$/.exec(source[2])?.[1];
                    // TeX splits the source line where it stopped; the rest is on the next line.
                    const rest = lines[next + 1]?.text ?? "";
                    source[2] = `${source[2]}${/^\s/.test(rest) ? rest.trimStart() : ""}`.trim();
                    index = next + 1;
                    break;
                }
            }

            const headline = trimMessage(message.replace(/^(?:LaTeX|(?:Package|Class) \S+) Error:\s*/, "").replace(/^==>\s*/, ""));
            add({
                severity: "error",
                message: headline || msg("LaTeX error"),
                detail: source?.[2] || undefined,
                command,
                hint: latexErrorHint(headline),
                line: located ? Number(located[2]) : source ? Number(source[1]) : undefined,
                file: located ? normalizePath(located[1]) : currentFile(),
                logLine: at,
            });
            continue;
        }

        // "LaTeX Warning: Reference `fig:1' undefined on input line 24."
        const warning = WARNING.exec(text);
        if (warning) {
            let message = warning[1];
            while (/^\([\w.-]+\)\s{2,}\S/.test(lines[index + 1]?.text ?? "")) {
                index += 1;
                message += ` ${lines[index].text.replace(/^\([\w.-]+\)/, "").trim()}`;
            }
            const inputLine = /on input line (\d+)/.exec(message)?.[1];
            const headline = trimMessage(message.replace(/\s*on input line \d+/, ""));

            add({
                severity: "warning",
                message: headline,
                hint: latexErrorHint(headline),
                line: inputLine ? Number(inputLine) : undefined,
                file: currentFile(),
                logLine: at,
            });
            continue;
        }

        // "Overfull \hbox (12.5pt too wide) in paragraph at lines 30--32"
        const box = BOX.exec(text);
        if (box) {
            const atLine = /at lines? (\d+)/.exec(text)?.[1];

            add({
                severity: "info",
                message: `${box[1]} \\${box[2]}box (${box[3]})`,
                hint: box[1] === "Overfull"
                    ? msg("Content runs past the margin; usually this only affects the layout.")
                    : msg("Text is spaced out to fill the space; usually this only affects the layout."),
                line: atLine ? Number(atLine) : undefined,
                file: currentFile(),
                logLine: at,
            });
            // The quoted text that follows can hold unbalanced parentheses.
            while (/^\s*(?:\[\]|\\)/.test(lines[index + 1]?.text ?? "")) index += 1;
            continue;
        }

        trackFiles(files, text);
    }

    return entries;
};

export const countBySeverity = (entries: LatexLogEntry[]) => ({
    error: entries.filter((entry) => entry.severity === "error").length,
    warning: entries.filter((entry) => entry.severity === "warning").length,
    info: entries.filter((entry) => entry.severity === "info").length,
});
