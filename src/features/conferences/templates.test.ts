import { describe, expect, it } from 'vitest';
import { fillTemplate, LATEX_TEMPLATES, withVietnameseFonts } from './templates';

describe('conference templates', () => {
    it('all load T5, since their placeholders are Vietnamese', () => {
        for (const template of LATEX_TEMPLATES) {
            expect(template.content, template.id).toMatch(/\\documentclass[^\n]*\n\\usepackage\[T5\]\{fontenc\}/);
        }
    });

    it('add T5 to a template saved before they had it, once', () => {
        const old = '\\documentclass[conference]{IEEEtran}\n\\usepackage{cite}\n\\title{{{TITLE}}}';
        const filled = fillTemplate(old, 'Phát hiện văn bản');

        expect(filled).toBe('\\documentclass[conference]{IEEEtran}\n\\usepackage[T5]{fontenc}\n\\usepackage{cite}\n\\title{Phát hiện văn bản}');
        expect(withVietnameseFonts(filled)).toBe(filled);
    });

    it('leave a document alone that already handles Vietnamese another way', () => {
        for (const source of [
            '\\documentclass{article}\n\\usepackage[utf8]{vietnam}',
            '\\documentclass{article}\n\\usepackage[T1,T5]{fontenc}',
            '% !TEX program = xelatex\n\\documentclass{article}',
            '\\section{No preamble here}',
        ]) {
            expect(withVietnameseFonts(source)).toBe(source);
        }
    });
});
