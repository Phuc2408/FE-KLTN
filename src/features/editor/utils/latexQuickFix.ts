import { ENVIRONMENTS, LATEX_COMMANDS } from '../codemirror/latex';
import type { LatexLogEntry } from './parseLatexLog';

export interface TextEdit {
    from: number;
    to: number;
    insert: string;
}

export interface LatexFix {
    edits: TextEdit[];
    /** 1-based line of the first edit. */
    line: number;
    /** That line as it is now; null when the fix adds a new line. */
    before: string | null;
    after: string;
}

/** Common commands beyond the ones the editor completes. */
const MORE_COMMANDS = [
    'chapter', 'paragraph', 'centering', 'hline', 'noindent', 'linewidth', 'textwidth', 'vspace', 'hspace',
    'include', 'pageref', 'bibitem', 'bibliographystyle', 'newcommand', 'renewcommand', 'today', 'thanks',
    'frac', 'sqrt', 'sum', 'int', 'left', 'right', 'alpha', 'beta', 'gamma', 'delta', 'lambda', 'sigma', 'theta',
    'leq', 'geq', 'neq', 'times', 'cdot', 'infty', 'partial', 'mathbf', 'mathrm', 'textsc', 'large', 'small',
];
const COMMANDS = [...new Set([...LATEX_COMMANDS, ...MORE_COMMANDS])];

/** Commands and environments that only exist once a package is loaded. */
const PACKAGE_OF_COMMAND: Record<string, string> = {
    includegraphics: 'graphicx', resizebox: 'graphicx', scalebox: 'graphicx', rotatebox: 'graphicx',
    href: 'hyperref', url: 'hyperref', autoref: 'hyperref',
    toprule: 'booktabs', midrule: 'booktabs', bottomrule: 'booktabs', cmidrule: 'booktabs',
    multirow: 'multirow', textcolor: 'xcolor', definecolor: 'xcolor', subcaption: 'subcaption',
    eqref: 'amsmath', text: 'amsmath', dfrac: 'amsmath', binom: 'amsmath', boldsymbol: 'amsmath',
    mathbb: 'amssymb', mathfrak: 'amssymb', citep: 'natbib', citet: 'natbib', cref: 'cleveref',
};
const PACKAGE_OF_ENVIRONMENT: Record<string, string> = {
    align: 'amsmath', 'align*': 'amsmath', gather: 'amsmath', 'gather*': 'amsmath', 'equation*': 'amsmath',
    cases: 'amsmath', matrix: 'amsmath', pmatrix: 'amsmath', bmatrix: 'amsmath', split: 'amsmath',
    lstlisting: 'listings', algorithm: 'algorithm', subfigure: 'subcaption', tabularx: 'tabularx',
    longtable: 'longtable', multicols: 'multicol', tikzpicture: 'tikz',
};

const VIETNAMESE = /[ăâđêôơưĂÂĐÊÔƠƯ\u0300-\u0323\u1EA0-\u1EF9]/;
/** Arguments that are names rather than text, where `_` is allowed. */
const NAME_ARGUMENT = /\\(?:label|\w*ref|\w*cite\w*|input|include\w*|url|href|usepackage|bibliography\w*)\*?(?:\[[^\]]*\])?\{[^}]*$/;

/** Edits that turn one word into the other, counting a swap of neighbours as one. */
const distance = (first: string, second: string) => {
    const rows = Array.from({ length: first.length + 1 }, (_, i) =>
        Array.from({ length: second.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
    for (let i = 1; i <= first.length; i += 1) {
        for (let j = 1; j <= second.length; j += 1) {
            rows[i][j] = Math.min(
                rows[i - 1][j] + 1,
                rows[i][j - 1] + 1,
                rows[i - 1][j - 1] + (first[i - 1] === second[j - 1] ? 0 : 1),
                i > 1 && j > 1 && first[i - 1] === second[j - 2] && first[i - 2] === second[j - 1]
                    ? rows[i - 2][j - 2] + 1 : Infinity,
            );
        }
    }
    return rows[first.length][second.length];
};

/** The one known name a typo is close to; null when none is, or several are. */
const closest = (name: string, known: string[]) => {
    const limit = name.length <= 4 ? 1 : 2;
    const ranked = [...new Set(known)]
        .map((candidate) => ({ candidate, away: distance(name, candidate) }))
        .filter(({ away }) => away > 0 && away <= limit)
        .sort((first, second) => first.away - second.away);
    return ranked.length > 0 && ranked[0].away !== ranked[1]?.away ? ranked[0].candidate : null;
};

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Blanks comments and escaped characters, keeping every position. */
const mask = (text: string) => text
    .replace(/\\[^A-Za-z\s]/g, '  ')
    .replace(/%.*/g, (comment) => ' '.repeat(comment.length));

const loadPackage = (source: string, name: string, options = ''): TextEdit[] | null => {
    const code = mask(source);
    const loaded = new RegExp(`\\\\usepackage\\s*(?:\\[[^\\]]*\\])?\\s*\\{[^}]*\\b${name}\\b[^}]*\\}`);
    const documentClass = /\\documentclass\s*(?:\[[^\]]*\])?\s*\{[^}]*\}/.exec(code);
    if (!documentClass || loaded.test(code)) {
        return null;
    }
    const at = documentClass.index + documentClass[0].length;
    return [{ from: at, to: at, insert: `\n\\usepackage${options}{${name}}` }];
};

/** Names of the environments still open at `at`, outermost first. */
const openEnvironments = (code: string, at: number) => {
    const open: string[] = [];
    for (const [, kind, name] of code.slice(0, at).matchAll(/\\(begin|end)\{([^}]*)\}/g)) {
        if (kind === 'begin') open.push(name);
        else if (open.at(-1) === name) open.pop();
    }
    return open;
};

const findEdits = (source: string, entry: LatexLogEntry): TextEdit[] | null => {
    const { message } = entry;

    if (/^Command \\(?:dj|DJ) unavailable in encoding/.test(message)) {
        return loadPackage(source, 'vietnam', '[utf8]');
    }

    const unicode = /^Unicode character (\S+)/.exec(message);
    if (unicode) {
        return VIETNAMESE.test(unicode[1].normalize('NFD')) || VIETNAMESE.test(unicode[1])
            ? loadPackage(source, 'vietnam', '[utf8]')
            : null;
    }

    // Everything below changes the reported line, so that line must still have the problem.
    const lines = source.split('\n');
    const line = entry.line ? lines[entry.line - 1] : undefined;
    if (line === undefined) {
        return null;
    }
    const start = lines.slice(0, entry.line! - 1).reduce((sum, text) => sum + text.length + 1, 0);
    const code = mask(line);
    const replace = (from: number, length: number, insert: string): TextEdit[] =>
        [{ from: start + from, to: start + from + length, insert }];

    if (message === 'Undefined control sequence' && entry.command) {
        const at = code.search(new RegExp(`\\\\${escapeRegExp(entry.command)}(?![A-Za-z])`));
        if (at === -1) return null;
        const needed = PACKAGE_OF_COMMAND[entry.command];
        if (needed) return loadPackage(source, needed);
        const name = closest(entry.command, [...COMMANDS, ...Object.keys(PACKAGE_OF_COMMAND)]);
        return name ? replace(at + 1, entry.command.length, name) : null;
    }

    if (message === "Too many }'s") {
        let depth = 0;
        const extra = [...code].findIndex((char) => {
            if (char === '{') depth += 1;
            if (char === '}') depth -= 1;
            return depth < 0;
        });
        if (extra === -1) return null;
        // "\section Title}": the opening brace was forgotten, rather than one } too many typed.
        const unopened = /(\\(?:(?:sub)*section|chapter|title|author|caption|text[a-z]{2}|emph|underline)\*?)(\s*)[^{}\\]+$/.exec(code.slice(0, extra));
        if (unopened) {
            return replace(unopened.index + unopened[1].length, unopened[2].length, '{');
        }
        return replace(extra, 1, '');
    }

    const mismatch = /^\\begin\{([^}]*)\}.* ended by \\end\{([^}]*)\}/.exec(message);
    if (mismatch) {
        const [, opened, closed] = mismatch;
        const at = code.indexOf(`\\end{${closed}}`);
        if (at === -1 || !openEnvironments(mask(source), start + at).includes(opened)) return null;
        // An outer environment is being closed, so the inner one lacks its \end.
        return openEnvironments(mask(source), start + at).includes(closed)
            ? replace(at, 0, `\\end{${opened}}\n`)
            : replace(at + '\\end{'.length, closed.length, opened);
    }

    const unknown = /^Environment (\S+) undefined/.exec(message)?.[1];
    if (unknown) {
        const at = code.indexOf(`\\begin{${unknown}}`);
        if (at === -1) return null;
        const needed = PACKAGE_OF_ENVIRONMENT[unknown];
        if (needed) return loadPackage(source, needed);
        const name = closest(unknown, [...ENVIRONMENTS, ...Object.keys(PACKAGE_OF_ENVIRONMENT)]);
        if (!name) return null;
        const edits = replace(at + '\\begin{'.length, unknown.length, name);
        const end = mask(source).indexOf(`\\end{${unknown}}`, start + at);
        if (end !== -1) {
            const from = end + '\\end{'.length;
            edits.push({ from, to: from + unknown.length, insert: name });
        }
        return edits;
    }

    if (message === 'Missing $ inserted') {
        for (const match of code.matchAll(/[A-Za-z0-9]+(?:[_^](?:\{[^{}]*\}|[A-Za-z0-9]+))+/g)) {
            const ahead = code.slice(0, match.index);
            if ((ahead.match(/\$/g)?.length ?? 0) % 2 === 1 || NAME_ARGUMENT.test(ahead)) continue;
            // snake_case words are text; a short base with an index is a formula.
            const isWord = /^[A-Za-z0-9]{2,}(?:_[A-Za-z0-9]{2,})+$/.test(match[0]);
            return replace(match.index, match[0].length, isWord ? match[0].replaceAll('_', '\\_') : `$${match[0]}$`);
        }
        return null;
    }

    if (message.startsWith('Misplaced alignment tab')) {
        const at = code.indexOf('&');
        return at === -1 ? null : replace(at, 1, '\\&');
    }

    return null;
};

/**
 * A concrete change for an error whose repair is predictable, worked out from
 * the current text; null when there is none or the text no longer has the problem.
 */
export const suggestLatexFix = (source: string, entry: LatexLogEntry): LatexFix | null => {
    const edits = entry.severity === 'error' ? findEdits(source, entry) : null;
    if (!edits) {
        return null;
    }

    const [{ from, to, insert }] = edits;
    const line = source.slice(0, from).split('\n').length;
    if (insert.includes('\n')) {
        return { edits, line: insert.startsWith('\n') ? line + 1 : line, before: null, after: insert.trim() };
    }
    const lineStart = source.lastIndexOf('\n', from - 1) + 1;
    const nextBreak = source.indexOf('\n', to);
    const lineEnd = nextBreak === -1 ? source.length : nextBreak;
    return {
        edits,
        line,
        before: source.slice(lineStart, lineEnd).trim(),
        after: (source.slice(lineStart, from) + insert + source.slice(to, lineEnd)).trim(),
    };
};
