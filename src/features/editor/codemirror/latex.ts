import { StreamLanguage, LanguageSupport } from '@codemirror/language';
import { stex } from '@codemirror/legacy-modes/mode/stex';
import type { CompletionContext, CompletionResult, Completion } from '@codemirror/autocomplete';

export const latexLanguage = StreamLanguage.define(stex);

/** Commands offered after typing a backslash. */
const COMMANDS: Completion[] = [
    { label: '\\section', type: 'keyword', detail: '{tiêu đề}', apply: '\\section{}' },
    { label: '\\subsection', type: 'keyword', detail: '{tiêu đề}', apply: '\\subsection{}' },
    { label: '\\subsubsection', type: 'keyword', detail: '{tiêu đề}', apply: '\\subsubsection{}' },
    { label: '\\textbf', type: 'function', detail: 'in đậm', apply: '\\textbf{}' },
    { label: '\\textit', type: 'function', detail: 'in nghiêng', apply: '\\textit{}' },
    { label: '\\texttt', type: 'function', detail: 'chữ đơn cách', apply: '\\texttt{}' },
    { label: '\\emph', type: 'function', detail: 'nhấn mạnh', apply: '\\emph{}' },
    { label: '\\underline', type: 'function', detail: 'gạch chân', apply: '\\underline{}' },
    { label: '\\footnote', type: 'function', detail: 'chú thích chân trang', apply: '\\footnote{}' },
    { label: '\\includegraphics', type: 'function', detail: '[width=...]{đường dẫn}', apply: '\\includegraphics{}' },
    { label: '\\label', type: 'function', detail: '{nhãn}', apply: '\\label{}' },
    { label: '\\ref', type: 'function', detail: '{nhãn}', apply: '\\ref{}' },
    { label: '\\eqref', type: 'function', detail: '{nhãn công thức}', apply: '\\eqref{}' },
    { label: '\\cite', type: 'function', detail: '{khoá trích dẫn}', apply: '\\cite{}' },
    { label: '\\caption', type: 'function', detail: '{mô tả}', apply: '\\caption{}' },
    { label: '\\usepackage', type: 'keyword', detail: '{gói}', apply: '\\usepackage{}' },
    { label: '\\documentclass', type: 'keyword', detail: '{lớp tài liệu}', apply: '\\documentclass{}' },
    { label: '\\begin', type: 'keyword', detail: '{môi trường}', apply: '\\begin{}' },
    { label: '\\end', type: 'keyword', detail: '{môi trường}', apply: '\\end{}' },
    { label: '\\item', type: 'keyword', detail: 'mục trong danh sách' },
    { label: '\\maketitle', type: 'keyword', detail: 'sinh trang tiêu đề' },
    { label: '\\tableofcontents', type: 'keyword', detail: 'sinh mục lục' },
    { label: '\\newpage', type: 'keyword', detail: 'sang trang mới' },
    { label: '\\input', type: 'keyword', detail: '{tệp}', apply: '\\input{}' },
    { label: '\\bibliography', type: 'keyword', detail: '{tệp .bib}', apply: '\\bibliography{}' },
    { label: '\\title', type: 'keyword', detail: '{tiêu đề}', apply: '\\title{}' },
    { label: '\\author', type: 'keyword', detail: '{tác giả}', apply: '\\author{}' },
    { label: '\\date', type: 'keyword', detail: '{ngày}', apply: '\\date{}' },
];

const ENVIRONMENTS = [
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
                detail: 'nhãn trong tài liệu',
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
                detail: 'trích dẫn',
            })),
            validFor: /^[^}\s]*$/,
        };
    }

    // \com... -> command names
    const commandMatch = context.matchBefore(/\\[a-zA-Z]*/);
    if (commandMatch && (commandMatch.from !== commandMatch.to || context.explicit)) {
        return {
            from: commandMatch.from,
            options: COMMANDS,
            validFor: /^\\[a-zA-Z]*$/,
        };
    }

    return null;
}

export const latex = () => new LanguageSupport(latexLanguage);
