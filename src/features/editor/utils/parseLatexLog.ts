import { msg } from "@/lib/i18n";
export type LogSeverity = "error" | "warning" | "info";

export interface LatexLogEntry {
    id: number;
    severity: LogSeverity;
    /** Short headline, e.g. "Undefined control sequence". */
    message: string;
    /** Extra context shown under the headline. */
    detail?: string;
    /** 1-based source line, when the log reports one. */
    line?: number;
    file?: string;
}

const CLEAN_TRAILING = /\.$/;

/**
 * Turns a raw pdflatex log into structured entries.
 *
 * pdflatex reports errors as a `!` line followed (usually) by an `l.<n>` line
 * carrying the offending source line, so the parser looks ahead for that
 * marker rather than treating each line independently.
 */
export const parseLatexLog = (log: string): LatexLogEntry[] => {
    if (!log?.trim()) {
        return [];
    }

    const lines = log.split(/\r?\n/);
    const entries: LatexLogEntry[] = [];
    let id = 0;
    let currentFile: string | undefined;

    const findLineNumber = (from: number) => {
        for (let offset = from; offset < Math.min(from + 6, lines.length); offset += 1) {
            const match = /^l\.(\d+)/.exec(lines[offset]);
            if (match) {
                return Number(match[1]);
            }
        }
        return undefined;
    };

    for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index];

        // Track the file currently being processed: "(./main.tex"
        const fileMatch = /\((?:\.\/)?([\w./-]+\.(?:tex|cls|sty|bib))/.exec(line);
        if (fileMatch) {
            currentFile = fileMatch[1];
        }

        // Hard errors: "! Undefined control sequence."
        if (line.startsWith("!")) {
            const message = line.replace(/^!\s*/, "").replace(CLEAN_TRAILING, "");

            // "! LaTeX Error: File `foo.sty' not found." reads better without the prefix.
            const cleaned = message.replace(/^LaTeX Error:\s*/, "");
            const lineNumber = findLineNumber(index + 1);

            const detailLine = lines
                .slice(index + 1, index + 4)
                .find((candidate) => candidate.trim() && !candidate.startsWith("l.") && !candidate.startsWith("!"));

            entries.push({
                id: (id += 1),
                severity: "error",
                message: cleaned || msg("LaTeX error"),
                detail: detailLine?.trim(),
                line: lineNumber,
                file: currentFile,
            });
            continue;
        }

        // "LaTeX Warning: Reference `fig:1' undefined on input line 24."
        const warningMatch = /^(?:LaTeX|Package\s+\w+)\s+Warning:\s*(.+)$/.exec(line);
        if (warningMatch) {
            const text = warningMatch[1];
            const inputLine = /on input line (\d+)/.exec(text)?.[1];

            entries.push({
                id: (id += 1),
                severity: "warning",
                message: text.replace(/\s*on input line \d+\.?$/, "").replace(CLEAN_TRAILING, ""),
                line: inputLine ? Number(inputLine) : undefined,
                file: currentFile,
            });
            continue;
        }

        // "Overfull \hbox (12.5pt too wide) in paragraph at lines 30--32"
        const boxMatch = /^(Overfull|Underfull)\s+\\([hv])box\s*\(([^)]*)\)/.exec(line);
        if (boxMatch) {
            const atLine = /at lines? (\d+)/.exec(line)?.[1];

            entries.push({
                id: (id += 1),
                severity: "info",
                message: `${boxMatch[1]} \\${boxMatch[2]}box (${boxMatch[3]})`,
                detail: msg("A line overflows the margin; usually this only affects the layout."),
                line: atLine ? Number(atLine) : undefined,
                file: currentFile,
            });
        }
    }

    return entries;
};

export const countBySeverity = (entries: LatexLogEntry[]) => ({
    error: entries.filter((entry) => entry.severity === "error").length,
    warning: entries.filter((entry) => entry.severity === "warning").length,
    info: entries.filter((entry) => entry.severity === "info").length,
});
