/**
 * Builds a genuinely valid single-page PDF in the browser so mock compiles
 * render in the real PDF viewer instead of showing a placeholder.
 *
 * Byte offsets in the xref table are computed as the file is assembled, which
 * is what makes the result acceptable to strict viewers such as Chrome's.
 * Everything is kept to ASCII: the standard Helvetica encoding cannot render
 * Vietnamese diacritics, so callers should pass de-accented text.
 */

const DIACRITICS: Record<string, string> = {
    a: "àáạảãâầấậẩẫăằắặẳẵ",
    e: "èéẹẻẽêềếệểễ",
    i: "ìíịỉĩ",
    o: "òóọỏõôồốộổỗơờớợởỡ",
    u: "ùúụủũưừứựửữ",
    y: "ỳýỵỷỹ",
    d: "đ",
};

/** Strips Vietnamese accents so text survives Helvetica's encoding. */
export const deaccent = (input: string) => {
    let output = "";

    for (const char of input) {
        const lower = char.toLowerCase();
        const base = Object.keys(DIACRITICS).find((key) => DIACRITICS[key].includes(lower));

        if (!base) {
            output += char.charCodeAt(0) < 128 ? char : "?";
            continue;
        }

        output += char === lower ? base : base.toUpperCase();
    }

    return output;
};

/** Escapes the characters that are special inside a PDF literal string. */
const escapePdfText = (input: string) =>
    deaccent(input).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

interface PdfLine {
    text: string;
    size?: number;
    /** Extra vertical space before this line, in points. */
    gap?: number;
}

export const buildMockPdf = (lines: PdfLine[]): Blob => {
    const pageHeight = 842;
    const marginX = 72;
    let cursorY = pageHeight - 96;

    const drawOps: string[] = [];

    for (const line of lines) {
        cursorY -= line.gap ?? 0;
        const size = line.size ?? 11;

        if (line.text.trim()) {
            drawOps.push(
                `BT /F1 ${size} Tf ${marginX} ${cursorY} Td (${escapePdfText(line.text)}) Tj ET`
            );
        }

        cursorY -= size * 1.6;

        if (cursorY < 72) {
            break;
        }
    }

    const contentStream = drawOps.join("\n");

    const objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 ${pageHeight}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>`,
        `<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    ];

    let pdf = "%PDF-1.4\n";
    const offsets: number[] = [];

    objects.forEach((body, index) => {
        offsets.push(pdf.length);
        pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
    });

    const xrefOffset = pdf.length;
    const total = objects.length + 1;

    pdf += `xref\n0 ${total}\n`;
    pdf += "0000000000 65535 f \n";
    for (const offset of offsets) {
        pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
    }

    pdf += `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

    // latin1 keeps one char == one byte, matching the computed offsets.
    const bytes = new Uint8Array(pdf.length);
    for (let index = 0; index < pdf.length; index += 1) {
        bytes[index] = pdf.charCodeAt(index) & 0xff;
    }

    return new Blob([bytes], { type: "application/pdf" });
};

/**
 * Very small LaTeX-to-text pass: enough to make the mock PDF resemble the
 * source document (title, author, sections, paragraphs).
 */
export const renderLatexToPdfLines = (latex: string): PdfLine[] => {
    const lines: PdfLine[] = [];

    const title = /\\title\{([^}]*)\}/.exec(latex)?.[1];
    const author = /\\author\{([^}]*)\}/.exec(latex)?.[1];

    if (title) {
        lines.push({ text: title, size: 20, gap: 0 });
    }
    if (author) {
        lines.push({ text: author, size: 11, gap: 8 });
    }

    const body = latex.split(/\\begin\{document\}/)[1] ?? latex;
    let sectionNumber = 0;
    let subsectionNumber = 0;

    for (const rawLine of body.split("\n")) {
        const line = rawLine.trim();

        if (!line || line.startsWith("%")) {
            continue;
        }

        const section = /\\section\{([^}]*)\}/.exec(line);
        if (section) {
            sectionNumber += 1;
            subsectionNumber = 0;
            lines.push({ text: `${sectionNumber}  ${section[1]}`, size: 14, gap: 18 });
            continue;
        }

        const subsection = /\\subsection\{([^}]*)\}/.exec(line);
        if (subsection) {
            subsectionNumber += 1;
            lines.push({
                text: `${sectionNumber}.${subsectionNumber}  ${subsection[1]}`,
                size: 12,
                gap: 12,
            });
            continue;
        }

        if (line.startsWith("\\item")) {
            lines.push({ text: `  -  ${stripCommands(line.replace(/^\\item\s*/, ""))}` });
            continue;
        }

        // Skip remaining control lines such as \maketitle, \end{itemize}, ...
        if (line.startsWith("\\")) {
            continue;
        }

        const text = stripCommands(line);
        if (text) {
            lines.push({ text });
        }
    }

    if (lines.length === 0) {
        lines.push({ text: "(empty document)", size: 11 });
    }

    return lines;
};

/** Unwraps common inline commands: \textbf{x} -> x */
const stripCommands = (input: string) =>
    input
        .replace(/\\(?:textbf|textit|texttt|emph|underline)\{([^}]*)\}/g, "$1")
        .replace(/\$([^$]*)\$/g, "$1")
        .replace(/\\[a-zA-Z]+/g, "")
        .replace(/[{}]/g, "")
        .trim();
