import { describe, expect, it } from 'vitest';
import { applyEdits } from './fileReferences';
import { suggestLatexFix } from './latexQuickFix';
import { parseLatexLog } from './parseLatexLog';

const doc = (body: string, preamble = '') =>
    `\\documentclass{article}${preamble}\n\\begin{document}\n${body}\n\\end{document}\n`;

/** The document after the suggested fix, or null; the body starts on line 3. */
const fixed = (source: string, message: string, line = 3, read = '') => {
    const [entry] = parseLatexLog(`./main.tex:${line}: ${message}\nl.${line} ${read}\n`);
    const fix = suggestLatexFix(source, entry);
    return fix && applyEdits(source, fix.edits.map((edit) => ({ ...edit })));
};
const UNDEFINED = 'Undefined control sequence.';

describe('suggestLatexFix', () => {
    it('corrects a misspelt command', () => {
        const source = doc('\\includegraphic{a.png}');
        expect(fixed(source, UNDEFINED, 3, '\\includegraphic')).toBe(doc('\\includegraphics{a.png}'));
        const [entry] = parseLatexLog(`./main.tex:3: ${UNDEFINED}\nl.3 \\includegraphic\n`);
        expect(suggestLatexFix(source, entry)).toMatchObject({
            line: 3, before: '\\includegraphic{a.png}', after: '\\includegraphics{a.png}',
        });
    });

    it('loads the package a command or environment needs, once', () => {
        expect(fixed(doc('\\toprule'), UNDEFINED, 3, '\\toprule')).toBe(doc('\\toprule', '\n\\usepackage{booktabs}'));
        expect(fixed(doc('\\toprule', '\\usepackage{booktabs}'), UNDEFINED, 3, '\\toprule')).toBeNull();
        expect(fixed(doc('\\begin{align}'), 'LaTeX Error: Environment align undefined.'))
            .toBe(doc('\\begin{align}', '\n\\usepackage{amsmath}'));
        expect(fixed(doc('ệ'), 'LaTeX Error: Unicode character ệ (U+1EC7)')).toBe(doc('ệ', '\n\\usepackage[utf8]{vietnam}'));
        expect(fixed(doc('đ'), 'LaTeX Error: Command \\dj unavailable in encoding OT1.')).toBe(doc('đ', '\n\\usepackage[utf8]{vietnam}'));
        expect(fixed(doc('中'), 'LaTeX Error: Unicode character 中 (U+4E2D)')).toBeNull();
    });

    it('repairs braces', () => {
        const message = "Too many }'s.";
        expect(fixed(doc('\\section Intro}'), message)).toBe(doc('\\section{Intro}'));
        expect(fixed(doc('\\section*Intro}'), message)).toBe(doc('\\section*{Intro}'));
        expect(fixed(doc('\\textbf{abc}} x'), message)).toBe(doc('\\textbf{abc} x'));
        expect(fixed(doc('\\textbf{abc} \\}'), message)).toBeNull();
    });

    it('repairs environments', () => {
        const message = (closed: string) => `LaTeX Error: \\begin{itemize} on input line 3 ended by \\end{${closed}}.`;
        expect(fixed(doc('\\begin{itemize}\n\\end{enumerate}'), message('enumerate'), 4))
            .toBe(doc('\\begin{itemize}\n\\end{itemize}'));
        expect(fixed(doc('\\begin{itemize}\n\\item a'), message('document'), 5))
            .toBe(doc('\\begin{itemize}\n\\item a\n\\end{itemize}'));
        expect(fixed(doc('\\begin{itemzie}\n\\end{itemzie}'), 'LaTeX Error: Environment itemzie undefined.'))
            .toBe(doc('\\begin{itemize}\n\\end{itemize}'));
    });

    it('repairs special characters in text', () => {
        const message = 'Missing $ inserted.';
        expect(fixed(doc('\\label{a_b} $x_1$ so a_1 = 5'), message)).toBe(doc('\\label{a_b} $x_1$ so $a_1$ = 5'));
        expect(fixed(doc('the file_name here'), message)).toBe(doc('the file\\_name here'));
        expect(fixed(doc('Tom \\& Ann & Bob'), 'Misplaced alignment tab character &.')).toBe(doc('Tom \\& Ann \\& Bob'));
    });

    it('offers nothing when the text changed or the repair is a guess', () => {
        expect(fixed(doc('\\includegraphics{a.png}'), UNDEFINED, 3, '\\includegraphic')).toBeNull();
        expect(fixed(doc('\\mycommand'), UNDEFINED, 3, '\\mycommand')).toBeNull();
        expect(fixed(doc('x'), UNDEFINED, 99, '\\foo')).toBeNull();
    });
});
