/**
 * Prose extraction for the academic reviewer. The revision service reads plain prose, not LaTeX
 * (contracts/frontend-workflows.md, "Academic revision"), so only the running text of a .tex file is
 * sent, and every sentence the service returns is mapped back to its exact place in the source.
 *
 * Each prose paragraph is a verbatim slice of the source, so an offset inside it maps to the source by
 * one addition. Paragraphs are joined by blank lines, which is how the service separates paragraphs.
 * Inline math, \cite and \ref stay in the text: the service masks them and puts them back unchanged.
 */

export interface ProseParagraph {
    /** Offset of the paragraph in the source text. */
    sourceStart: number;
    /** The paragraph, exactly as in the source. */
    text: string;
}

export interface ProseChunk {
    /** Paragraphs joined by blank lines: what is sent to the service. */
    text: string;
    parts: Array<{ textStart: number; paragraph: ProseParagraph }>;
}

const SKIP_ENVIRONMENTS = new Set([
    'equation', 'equation*', 'align', 'align*', 'alignat', 'alignat*', 'gather', 'gather*', 'multline', 'multline*',
    'eqnarray', 'eqnarray*', 'displaymath', 'math', 'split', 'cases', 'figure', 'figure*', 'table', 'table*',
    'tabular', 'tabular*', 'tabularx', 'longtable', 'verbatim', 'verbatim*', 'lstlisting', 'minted', 'algorithm',
    'algorithm*', 'algorithmic', 'algorithmic*', 'thebibliography', 'tikzpicture', 'filecontents', 'comment',
    'subfigure', 'wrapfigure', 'titlepage', 'appendices',
]);

/** Lines that start with one of these commands are structure, not prose. */
const STRUCTURAL = new RegExp(
    '^\\\\(?:documentclass|usepackage|RequirePackage|title|author|date|maketitle|tableofcontents|listoffigures|' +
        'listoftables|part|chapter|section|subsection|subsubsection|paragraph|subparagraph|label|caption|input|' +
        'include|includeonly|bibliography|bibliographystyle|printbibliography|addbibresource|newcommand|' +
        'renewcommand|providecommand|newenvironment|def|let|setlength|setcounter|addtocounter|centering|' +
        'raggedright|raggedleft|includegraphics|vspace|hspace|newpage|clearpage|cleardoublepage|pagebreak|' +
        'linebreak|hline|toprule|midrule|bottomrule|cline|appendix|keywords|thanks|affiliation|address|email|' +
        'IEEEauthorblockN|IEEEauthorblockA|IEEEoverridecommandlockouts|acknowledgments|begin|end|footnotetext|' +
        'pagestyle|thispagestyle|graphicspath|hypersetup|geometry|small|footnotesize|large|Large|bigskip|medskip|' +
        'smallskip)(?![a-zA-Z])',
);
const BEGIN = /^\\begin\{([^}]+)\}/;
const LEADING = /^(?:\\item(?:\s*\[[^\]]*\])?|\\noindent)\s*/;

/** Index of the first `%` that starts a comment (not `\%`), or -1. */
function commentStart(line: string): number {
    for (let index = 0; index < line.length; index += 1) {
        if (line[index] === '%') {
            let slashes = 0;
            for (let back = index - 1; back >= 0 && line[back] === '\\'; back -= 1) slashes += 1;
            if (slashes % 2 === 0) return index;
        }
    }
    return -1;
}

const hasWords = (text: string) => (text.match(/[A-Za-z]{2,}/g) ?? []).length >= 3;

/** Prose paragraphs of a LaTeX (or plain text) source, each a verbatim slice of it. */
export function extractProse(source: string): ProseParagraph[] {
    let bodyStart = 0;
    let bodyEnd = source.length;
    const begin = source.indexOf('\\begin{document}');
    if (begin !== -1) {
        bodyStart = begin + '\\begin{document}'.length;
        const end = source.indexOf('\\end{document}', bodyStart);
        if (end !== -1) bodyEnd = end;
    }

    const paragraphs: ProseParagraph[] = [];
    let open: { start: number; end: number } | null = null;
    const close = () => {
        if (open && open.end > open.start) {
            const text = source.slice(open.start, open.end);
            if (hasWords(text)) paragraphs.push({ sourceStart: open.start, text });
        }
        open = null;
    };

    let skipping: string | null = null;
    let displayMath: '\\[' | '$$' | null = null;
    let position = bodyStart;
    while (position < bodyEnd) {
        const newline = source.indexOf('\n', position);
        const lineEnd = newline === -1 || newline > bodyEnd ? bodyEnd : newline;
        const raw = source.slice(position, lineEnd).replace(/\r$/, '');
        const lineStart = position;
        position = lineEnd + 1;

        const indent = raw.length - raw.trimStart().length;
        const trimmed = raw.trim();

        if (skipping) {
            if (trimmed.includes(`\\end{${skipping}}`)) skipping = null;
            continue;
        }
        if (displayMath) {
            if (trimmed.includes(displayMath === '\\[' ? '\\]' : '$$')) displayMath = null;
            continue;
        }
        if (!trimmed || trimmed.startsWith('%')) {
            close();
            continue;
        }
        const environment = BEGIN.exec(trimmed)?.[1];
        if (environment && SKIP_ENVIRONMENTS.has(environment)) {
            close();
            if (!trimmed.includes(`\\end{${environment}}`)) skipping = environment;
            continue;
        }
        if (trimmed.startsWith('\\[') || trimmed.startsWith('$$')) {
            close();
            const marker = trimmed.startsWith('\\[') ? '\\[' : '$$';
            const rest = trimmed.slice(2);
            if (!rest.includes(marker === '\\[' ? '\\]' : '$$')) displayMath = marker;
            continue;
        }
        if (STRUCTURAL.test(trimmed)) {
            close();
            continue;
        }

        const leading = LEADING.exec(trimmed)?.[0].length ?? 0;
        if (leading) close();                                   // \item and \noindent start a paragraph
        const cut = commentStart(raw);
        let contentEnd = cut === -1 ? raw.length : cut;
        while (contentEnd > 0 && /\s/.test(raw[contentEnd - 1])) contentEnd -= 1;
        const contentStart = indent + leading;
        if (contentEnd > contentStart) {
            if (open) open.end = lineStart + contentEnd;
            else open = { start: lineStart + contentStart, end: lineStart + contentEnd };
        }
        if (cut !== -1) close();                                // keep each paragraph one contiguous slice
    }
    close();
    return paragraphs;
}

/** Groups paragraphs into texts the service accepts (it refuses more than 20,000 characters or 200 sentences). */
export function chunkProse(paragraphs: ProseParagraph[], maxChars = 12000): ProseChunk[] {
    const chunks: ProseChunk[] = [];
    let current: ProseChunk = { text: '', parts: [] };
    for (const paragraph of paragraphs) {
        if (paragraph.text.length > maxChars) continue;         // a single huge paragraph is not prose worth sending
        const separator = current.text ? '\n\n' : '';
        if (current.text && current.text.length + separator.length + paragraph.text.length > maxChars) {
            chunks.push(current);
            current = { text: '', parts: [] };
        }
        const textStart = current.text ? current.text.length + 2 : 0;
        current.text = current.text ? `${current.text}\n\n${paragraph.text}` : paragraph.text;
        current.parts.push({ textStart, paragraph });
    }
    if (current.text) chunks.push(current);
    return chunks;
}

/** Maps a [start, end) range of a chunk's text to the source, or null if it crosses a paragraph boundary. */
export function toSourceRange(chunk: ProseChunk, start: number, end: number): { start: number; end: number; paragraph: ProseParagraph } | null {
    for (const part of chunk.parts) {
        const partEnd = part.textStart + part.paragraph.text.length;
        if (start >= part.textStart && end <= partEnd) {
            return {
                start: part.paragraph.sourceStart + (start - part.textStart),
                end: part.paragraph.sourceStart + (end - part.textStart),
                paragraph: part.paragraph,
            };
        }
    }
    return null;
}

/** 1-based line of an offset. */
export function lineAt(source: string, offset: number): number {
    let line = 1;
    for (let index = 0; index < offset && index < source.length; index += 1) {
        if (source.charCodeAt(index) === 10) line += 1;
    }
    return line;
}

/** True when a sentence can be replaced safely: its inline math and braces are balanced. */
export function isSafeSlice(text: string): boolean {
    let dollars = 0;
    let depth = 0;
    for (let index = 0; index < text.length; index += 1) {
        const char = text[index];
        const escaped = index > 0 && text[index - 1] === '\\';
        if (char === '$' && !escaped) dollars += 1;
        if (char === '{' && !escaped) depth += 1;
        if (char === '}' && !escaped) {
            depth -= 1;
            if (depth < 0) return false;
        }
    }
    return dollars % 2 === 0 && depth === 0;
}
