import { msg } from "@/lib/i18n";
/**
 * Built-in starting points for a conference's main.tex. `{{TITLE}}` is
 * replaced with the paper title when a group creates its project. An advisor
 * can also import their own .tex file, stored with templateId `custom`.
 */

export interface LatexTemplate {
    id: string;
    name: string;
    description: string;
    content: string;
}

export const CUSTOM_TEMPLATE_ID = 'custom';

export const LATEX_TEMPLATES: LatexTemplate[] = [
    {
        id: 'ieee-conference',
        name: 'IEEE Conference',
        description: msg("IEEEtran, two columns: RIVF, ATC, KSE…"),
        content: `\\documentclass[conference]{IEEEtran}
\\usepackage[T5]{fontenc}
\\usepackage{cite}
\\usepackage{amsmath,amssymb}
\\usepackage{graphicx}

\\begin{document}

\\title{{{TITLE}}}

\\author{\\IEEEauthorblockN{Author 1}
\\IEEEauthorblockA{Faculty of Information Science and Engineering\\\\
University of Information Technology, VNU-HCM\\\\
email@gm.uit.edu.vn}
}

\\maketitle

\\begin{abstract}
Abstract of the paper (150--250 words).
\\end{abstract}

\\begin{IEEEkeywords}
keyword 1, keyword 2
\\end{IEEEkeywords}

\\section{Introduction}
Start writing here.

\\section{Related Work}

\\section{Method}

\\section{Experiments}

\\section{Conclusion}

\\bibliographystyle{IEEEtran}
\\bibliography{references}

\\end{document}
`,
    },
    {
        id: 'springer-lncs',
        name: 'Springer LNCS',
        description: msg("llncs, one column: conferences published in LNCS"),
        content: `\\documentclass[runningheads]{llncs}
\\usepackage[T5]{fontenc}
\\usepackage{amsmath,amssymb}
\\usepackage{graphicx}

\\begin{document}

\\title{{{TITLE}}}

\\author{Author 1 \\and Author 2}
\\institute{University of Information Technology, VNU-HCM \\email{email@gm.uit.edu.vn}}

\\maketitle

\\begin{abstract}
Abstract of the paper (150--250 words).
\\keywords{keyword 1 \\and keyword 2}
\\end{abstract}

\\section{Introduction}
Start writing here.

\\section{Related Work}

\\section{Method}

\\section{Experiments}

\\section{Conclusion}

\\bibliographystyle{splncs04}
\\bibliography{references}

\\end{document}
`,
    },
    {
        id: 'article',
        name: 'Article (basic)',
        description: msg("The standard article class, for conferences without a template"),
        content: `\\documentclass[11pt]{article}
\\usepackage[T5]{fontenc}
\\usepackage{amsmath,amssymb}
\\usepackage{graphicx}

\\title{{{TITLE}}}
\\author{Author 1 \\and Author 2}

\\begin{document}
\\maketitle

\\begin{abstract}
Abstract of the paper.
\\end{abstract}

\\section{Introduction}
Start writing here.

\\section{Method}

\\section{Conclusion}

\\end{document}
`,
    },
];

export const DEFAULT_TEMPLATE = LATEX_TEMPLATES[0];

const DOCUMENT_CLASS = /\\documentclass(?:\[[^\]]*\])?\{[^}]+\}/;
/** Already set up for Vietnamese: T5 fonts, the vietnam package, or a Unicode engine. */
const HAS_VIETNAMESE_SETUP = /\\usepackage\[[^\]]*\bT5\b[^\]]*\]\{fontenc\}|\\usepackage(?:\[[^\]]*\])?\{vietnam\}|\\usepackage(?:\[[^\]]*\])?\{fontspec\}|%\s*!TEX\s+(?:TS-)?program\s*=\s*(?:xe|lua)latex/i;

/**
 * pdfLaTeX's default encoding has no glyphs for letters such as ệ or ả, so a
 * template with Vietnamese placeholders, or a Vietnamese title, would not
 * compile. Conferences created before the templates carried T5 keep their old
 * copy, so it is added here when missing.
 */
export const withVietnameseFonts = (source: string) => {
    const documentClass = DOCUMENT_CLASS.exec(source);
    if (!documentClass || HAS_VIETNAMESE_SETUP.test(source)) {
        return source;
    }
    const at = documentClass.index + documentClass[0].length;
    return `${source.slice(0, at)}\n\\usepackage[T5]{fontenc}${source.slice(at)}`;
};

export const fillTemplate = (content: string, title: string) =>
    withVietnameseFonts(content.replaceAll('{{TITLE}}', title.trim() || msg("Untitled Paper")));
