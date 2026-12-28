import { describe, expect, it } from 'vitest';
import { countBySeverity, parseLatexLog } from './parseLatexLog';

const log = (...lines: string[]) => lines.join('\n');

describe('parseLatexLog', () => {
    it('reads an error in the file:line:error style of the compile service', () => {
        const entries = parseLatexLog(log(
            '(./main.tex',
            "./main.tex:12: Too many }'s.",
            'l.12 \\section Introduction}',
            '                           ',
            "You've closed more groups than you opened.",
            '',
            './main.tex:12:  ==> Fatal error occurred, no output PDF file produced!',
        ));

        expect(entries).toHaveLength(1);
        expect(entries[0]).toMatchObject({
            severity: 'error', message: "Too many }'s", detail: '\\section Introduction}',
            file: 'main.tex', line: 12, logLine: 1,
        });
        expect(entries[0].hint).toBeTruthy();
    });

    it('still reads classic errors, placed in the file TeX had open', () => {
        expect(parseLatexLog(log(
            '(./main.tex (./chapters/intro.tex (/usr/share/x.sty)',
            '! Undefined control sequence.',
            'l.7 \\foo',
            '        bar',
        ))).toMatchObject([
            { message: 'Undefined control sequence', detail: '\\foobar', file: 'chapters/intro.tex', line: 7 },
        ]);
    });

    it('joins a message continued on an indented line', () => {
        expect(parseLatexLog(log(
            './main.tex:16: LaTeX Error: Unicode character ả (U+1EA3)',
            '               not set up for use with LaTeX.',
            '',
            'See the LaTeX manual or LaTeX Companion for explanation.',
            'Type  H <return>  for immediate help.',
            ' ...                                              ',
            '                                                  ',
            'l.16 \\maketitle',
            '               ',
        ))).toMatchObject([{
            message: 'Unicode character ả (U+1EA3) not set up for use with LaTeX',
            detail: '\\maketitle', line: 16,
        }]);
    });

    it('rejoins lines TeX broke at 79 bytes', () => {
        const text = "LaTeX Warning: File `a-rather-long-picture-name-for-a-figure.png' not found on input line 11.";
        expect(parseLatexLog(log('(./main.tex', text.slice(0, 79), text.slice(79)))).toMatchObject([
            { severity: 'warning', message: "File `a-rather-long-picture-name-for-a-figure.png' not found", line: 11 },
        ]);
    });

    it('returns to the parent file once an included one is closed', () => {
        expect(parseLatexLog(log(
            '(./main.tex (./a.tex) (Font) [1]',
            "LaTeX Warning: Reference `x' on page 1 undefined on input line 3.",
        ))[0]).toMatchObject({ file: 'main.tex', line: 3 });
    });

    it('reads package warnings and boxes, and drops repeats', () => {
        const box = 'Overfull \\hbox (12.5pt too wide) in paragraph at lines 30--32';
        const entries = parseLatexLog(log(
            '(./main.tex',
            'Package epstopdf-base Warning: Shell escape',
            '(epstopdf-base)                is disabled.',
            box, '[]\\OT1/cmr/m/n/10 text (left open', '', box, '',
            "LaTeX Warning: Citation `k' on page 1 undefined on input line 40.",
        ));

        expect(countBySeverity(entries)).toEqual({ error: 0, warning: 2, info: 1 });
        expect(entries[0].message).toBe('Shell escape is disabled');
        expect(entries[2]).toMatchObject({ file: 'main.tex', line: 40 });
    });

    it('keeps a lone emergency stop, and finds nothing in plain text', () => {
        expect(parseLatexLog('! Emergency stop.')).toMatchObject([{ message: 'Emergency stop' }]);
        expect(parseLatexLog('Could not send the compile request.\nNetwork Error')).toEqual([]);
        expect(parseLatexLog('')).toEqual([]);
    });
});
