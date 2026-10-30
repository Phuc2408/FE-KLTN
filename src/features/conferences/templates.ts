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
        description: 'IEEEtran, hai cột — RIVF, ATC, KSE…',
        content: `\\documentclass[conference]{IEEEtran}
\\usepackage{cite}
\\usepackage{amsmath,amssymb}
\\usepackage{graphicx}

\\begin{document}

\\title{{{TITLE}}}

\\author{\\IEEEauthorblockN{Tác giả 1}
\\IEEEauthorblockA{Khoa Khoa học và Kỹ thuật Thông tin\\\\
Trường ĐH Công nghệ Thông tin, ĐHQG-HCM\\\\
email@gm.uit.edu.vn}
}

\\maketitle

\\begin{abstract}
Tóm tắt bài báo (150--250 từ).
\\end{abstract}

\\begin{IEEEkeywords}
từ khoá 1, từ khoá 2
\\end{IEEEkeywords}

\\section{Introduction}
Bắt đầu viết ở đây.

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
        description: 'llncs, một cột — các hội nghị xuất bản trong LNCS',
        content: `\\documentclass[runningheads]{llncs}
\\usepackage{amsmath,amssymb}
\\usepackage{graphicx}

\\begin{document}

\\title{{{TITLE}}}

\\author{Tác giả 1 \\and Tác giả 2}
\\institute{Trường ĐH Công nghệ Thông tin, ĐHQG-HCM \\email{email@gm.uit.edu.vn}}

\\maketitle

\\begin{abstract}
Tóm tắt bài báo (150--250 từ).
\\keywords{từ khoá 1 \\and từ khoá 2}
\\end{abstract}

\\section{Introduction}
Bắt đầu viết ở đây.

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
        name: 'Article (cơ bản)',
        description: 'Lớp article chuẩn, dùng khi hội nghị chưa có template',
        content: `\\documentclass[11pt]{article}
\\usepackage{amsmath,amssymb}
\\usepackage{graphicx}

\\title{{{TITLE}}}
\\author{Tác giả 1 \\and Tác giả 2}

\\begin{document}
\\maketitle

\\begin{abstract}
Tóm tắt bài báo.
\\end{abstract}

\\section{Introduction}
Bắt đầu viết ở đây.

\\section{Method}

\\section{Conclusion}

\\end{document}
`,
    },
];

export const DEFAULT_TEMPLATE = LATEX_TEMPLATES[0];

export const fillTemplate = (content: string, title: string) =>
    content.replaceAll('{{TITLE}}', title.trim() || 'Untitled Paper');
