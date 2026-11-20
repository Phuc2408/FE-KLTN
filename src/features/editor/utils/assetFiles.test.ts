import { describe, expect, it } from 'vitest';
import {
    clampToDocumentBody,
    ensureGraphicxPackage,
    figureSnippet,
    figureSnippets,
    graphicxInsertion,
    isLatexGraphic,
    isUploadableAsset,
    uploadErrorMessage,
} from './assetFiles';

const file = (name: string, type = '') => new File(['x'], name, { type });

describe('asset files', () => {
    it('accepts what the upload button accepts, but inserts only formats pdfLaTeX can place', () => {
        expect(isUploadableAsset(file('a.webp', 'image/webp'))).toBe(true);
        expect(isUploadableAsset(file('figure.EPS'))).toBe(true);
        expect(isUploadableAsset(file('notes.docx'))).toBe(false);

        expect(isLatexGraphic(file('a.PNG', 'image/png'))).toBe(true);
        expect(isLatexGraphic(file('plot.pdf', 'application/pdf'))).toBe(true);
        expect(isLatexGraphic(file('a.webp', 'image/webp'))).toBe(false);
        expect(isLatexGraphic(file('logo.svg', 'image/svg+xml'))).toBe(false);
    });

    it('adds graphicx after \\documentclass only when a root document lacks it', () => {
        const root = '\\documentclass[12pt]{article}\n\\begin{document}\n\\end{document}';
        expect(ensureGraphicxPackage(root)).toBe(
            '\\documentclass[12pt]{article}\n\\usepackage{graphicx}\n\\begin{document}\n\\end{document}'
        );
        expect(graphicxInsertion('\\documentclass{article}\n\\usepackage{amsmath,graphicx}')).toBeNull();
        expect(graphicxInsertion('\\documentclass{article}\n\\usepackage[final]{graphicx}')).toBeNull();
        // A chapter has no preamble, so a \usepackage there would break the build.
        expect(ensureGraphicxPackage('\\section{Intro}\nText')).toBe('\\section{Intro}\nText');
    });

    it('keeps an inserted figure inside the document body', () => {
        const source = '\\documentclass{article}\n\\begin{document}\nHello\n\\end{document}\n';
        const begin = source.indexOf('\\begin{document}') + '\\begin{document}'.length;
        const end = source.indexOf('\\end{document}');

        expect(clampToDocumentBody(source, source.length)).toBe(end); // below the last line
        expect(clampToDocumentBody(source, 3)).toBe(begin); // in the preamble
        expect(clampToDocumentBody(source, source.indexOf('Hello'))).toBe(source.indexOf('Hello'));
        // A chapter has no body markers to respect.
        expect(clampToDocumentBody('\\section{A}\ntext', 5)).toBe(5);
    });

    it('builds a figure whose label is valid whatever the file is called', () => {
        const snippet = figureSnippet('images/Biểu đồ_kết quả (1).png');

        expect(snippet).toContain('\\includegraphics[width=0.8\\linewidth]{images/Biểu đồ_kết quả (1).png}');
        expect(snippet).toContain('\\label{fig:bieu-do-ket-qua-1}');
        // An underscore in a caption would not compile, so the caption starts empty.
        expect(snippet).toContain('\\caption{}');
        expect(figureSnippet('images/___.png')).toContain('\\label{fig:image}');
    });

    it('numbers a label the document or the same drop already uses', () => {
        const text = figureSnippets(['chart.png', 'images/chart.png'], 'x \\label{fig:chart} y');

        expect(text).not.toContain('\\label{fig:chart}');
        expect(text).toContain('\\label{fig:chart-2}');
        expect(text).toContain('\\label{fig:chart-3}');
    });

    it('explains a name clash and a file over the limit', () => {
        expect(uploadErrorMessage({ code: 'NODE_NAME_CONFLICT' }, 'a.png')).toContain('A file named “a.png” already exists');
        expect(uploadErrorMessage({ code: 'UPLOAD_TOO_LARGE' }, 'a.png')).toContain('larger than 10 MB');
        expect(uploadErrorMessage(new Error('network'), 'a.png')).toBe('Could not upload “a.png”.');
    });
});
