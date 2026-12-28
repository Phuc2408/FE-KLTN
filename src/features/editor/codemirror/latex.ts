import { StreamLanguage, LanguageSupport } from '@codemirror/language';
import { stex } from '@codemirror/legacy-modes/mode/stex';
import type { CompletionContext, CompletionResult, Completion } from '@codemirror/autocomplete';
import { msg } from '@/lib/i18n';
import { et } from './editorLocale';

export const latexLanguage = StreamLanguage.define(stex);

/** Commands offered after typing a backslash. */
const COMMANDS: Completion[] = [
    { label: '\\section', type: 'keyword', detail: '{title}', apply: '\\section{}' },
    { label: '\\subsection', type: 'keyword', detail: '{title}', apply: '\\subsection{}' },
    { label: '\\subsubsection', type: 'keyword', detail: '{title}', apply: '\\subsubsection{}' },
    { label: '\\textbf', type: 'function', detail: 'bold', apply: '\\textbf{}' },
    { label: '\\textit', type: 'function', detail: 'italic', apply: '\\textit{}' },
    { label: '\\texttt', type: 'function', detail: 'monospace', apply: '\\texttt{}' },
    { label: '\\emph', type: 'function', detail: 'emphasis', apply: '\\emph{}' },
    { label: '\\underline', type: 'function', detail: 'underline', apply: '\\underline{}' },
    { label: '\\footnote', type: 'function', detail: 'footnote', apply: '\\footnote{}' },
    { label: '\\includegraphics', type: 'function', detail: '[width=...]{path}', apply: '\\includegraphics{}' },
    { label: '\\label', type: 'function', detail: '{label}', apply: '\\label{}' },
    { label: '\\ref', type: 'function', detail: '{label}', apply: '\\ref{}' },
    { label: '\\eqref', type: 'function', detail: msg("{equation label}"), apply: '\\eqref{}' },
    { label: '\\cite', type: 'function', detail: msg("{citation key}"), apply: '\\cite{}' },
    { label: '\\caption', type: 'function', detail: '{caption}', apply: '\\caption{}' },
    { label: '\\usepackage', type: 'keyword', detail: '{package}', apply: '\\usepackage{}' },
    { label: '\\documentclass', type: 'keyword', detail: msg("{document class}"), apply: '\\documentclass{}' },
    { label: '\\begin', type: 'keyword', detail: '{environment}', apply: '\\begin{}' },
    { label: '\\end', type: 'keyword', detail: '{environment}', apply: '\\end{}' },
    { label: '\\item', type: 'keyword', detail: msg("list item") },
    { label: '\\maketitle', type: 'keyword', detail: msg("make the title") },
    { label: '\\tableofcontents', type: 'keyword', detail: msg("table of contents") },
    { label: '\\newpage', type: 'keyword', detail: msg("new page") },
    { label: '\\input', type: 'keyword', detail: '{file}', apply: '\\input{}' },
    { label: '\\bibliography', type: 'keyword', detail: msg("{.bib file}"), apply: '\\bibliography{}' },
    { label: '\\title', type: 'keyword', detail: '{title}', apply: '\\title{}' },
    { label: '\\author', type: 'keyword', detail: '{author}', apply: '\\author{}' },
    { label: '\\date', type: 'keyword', detail: '{date}', apply: '\\date{}' },
];

/** Names without the backslash, also used to recognise typos. */
export const LATEX_COMMANDS = COMMANDS.map(({ label }) => label.slice(1));

export const ENVIRONMENTS = [
    'document', 'itemize', 'enumerate', 'description', 'figure', 'table', 'tabular',
    'equation', 'align', 'gather', 'center', 'quote', 'verbatim', 'abstract',
    'thebibliography', 'matrix', 'cases', 'algorithm',
];

/**
 * Completes `\commands`, environment names inside \begin{}/\end{}, and
 * cross-references from the \label{...} actually present in the document.
 */
export function latexCompletions(context: CompletionContext): CompletionResult | null {
    const doc = context.state.doc.toString();

    // \begin{...} / \end{...} -> environment names
    const envMatch = context.matchBefore(/\\(?:begin|end)\{[a-zA-Z*]*/);
    if (envMatch) {
        const braceIndex = envMatch.text.indexOf('{');
        return {
            from: envMatch.from + braceIndex + 1,
            options: ENVIRONMENTS.map((name) => ({ label: name, type: 'class' })),
            validFor: /^[a-zA-Z*]*$/,
        };
    }

    // \ref{...} / \eqref{...} -> labels declared in this document
    const refMatch = context.matchBefore(/\\(?:eq)?ref\{[^}\s]*/);
    if (refMatch) {
        const labels = [...doc.matchAll(/\\label\{([^}]+)\}/g)].map((match) => match[1]);
        const braceIndex = refMatch.text.indexOf('{');

        return {
            from: refMatch.from + braceIndex + 1,
            options: Array.from(new Set(labels)).map((label) => ({
                label,
                type: 'variable',
                detail: et("label in the document"),
            })),
            validFor: /^[^}\s]*$/,
        };
    }

    // \cite{...} -> keys from any \bibitem in the document
    const citeMatch = context.matchBefore(/\\cite\{[^}\s]*/);
    if (citeMatch) {
        const keys = [...doc.matchAll(/\\bibitem(?:\[[^\]]*\])?\{([^}]+)\}/g)].map((match) => match[1]);
        const braceIndex = citeMatch.text.indexOf('{');

        return {
            from: citeMatch.from + braceIndex + 1,
            options: Array.from(new Set(keys)).map((key) => ({
                label: key,
                type: 'variable',
                detail: 'citation',
            })),
            validFor: /^[^}\s]*$/,
        };
    }

    // \com... -> command names
    const commandMatch = context.matchBefore(/\\[a-zA-Z]*/);
    if (commandMatch && (commandMatch.from !== commandMatch.to || context.explicit)) {
        return {
            from: commandMatch.from,
            // The details read in the interface language; the commands themselves stay LaTeX.
            options: COMMANDS.map((command) => (command.detail ? { ...command, detail: et(command.detail) } : command)),
            validFor: /^\\[a-zA-Z]*$/,
        };
    }

    return null;
}

export const latex = () => new LanguageSupport(latexLanguage);
