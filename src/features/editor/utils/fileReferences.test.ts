import { describe, expect, it } from 'vitest';
import {
    applyEdits,
    graphicsDirs,
    referenceEdits,
    referenceRanges,
    referenceTargetOf,
    renameDirs,
    type ReferenceRename,
} from './fileReferences';

const run = (source: string, rename: ReferenceRename, dirs: string[] = []) =>
    applyEdits(source, referenceEdits(source, rename, dirs));
const image = (oldPath: string, newPath: string): ReferenceRename => ({ oldPath, newPath, target: 'graphics' });

describe('file references', () => {
    it('renames every \\includegraphics of the image and nothing else', () => {
        const source = [
            '\\includegraphics[width=0.8\\linewidth]{images/chart.png}',
            '\\includegraphics*{ images/chart.png }',
            '\\includegraphics{images/chart.png.bak}',
            '\\includegraphics{other/chart.png}',
            'See images/chart.png in the text.',
        ].join('\n');

        expect(run(source, image('images/chart.png', 'images/Kết quả.png'))).toBe([
            '\\includegraphics[width=0.8\\linewidth]{images/Kết quả.png}',
            '\\includegraphics*{ images/Kết quả.png }',
            '\\includegraphics{images/chart.png.bak}',
            '\\includegraphics{other/chart.png}',
            'See images/chart.png in the text.',
        ].join('\n'));
    });

    it('follows an image written without the extension or with ./', () => {
        const source = '\\includegraphics{images/chart}\n\\includegraphics{./images/chart.png}';

        expect(run(source, image('images/chart.png', 'images/result.jpg')))
            .toBe('\\includegraphics{images/result}\n\\includegraphics{./images/result.jpg}');
    });

    it('follows an image written relative to a \\graphicspath folder', () => {
        const main = '\\graphicspath{{./images/}{figures/}}\n\\begin{document}';
        const dirs = graphicsDirs([main]);
        expect(dirs).toEqual(['images/', 'figures/']);

        const chapter = '\\includegraphics{chart}\n\\includegraphics{chart.png}\n\\includegraphics{figures/x.png}';
        expect(run(chapter, image('images/chart.png', 'images/Kết quả.png'), dirs))
            .toBe('\\includegraphics{Kết quả}\n\\includegraphics{Kết quả.png}\n\\includegraphics{figures/x.png}');
    });

    it('carries images and \\graphicspath along when their folder is renamed', () => {
        const rename: ReferenceRename = { oldPath: 'images', newPath: 'figs', target: 'folder' };
        const source = '\\graphicspath{{images/}{images/sub/}{imagesX/}}\n\\includegraphics{images/a.png}\n\\includegraphics{b.png}\n\\input{images/notes}';

        // b.png resolves through \graphicspath, which is rewritten instead.
        expect(run(source, rename, graphicsDirs([source])))
            .toBe('\\graphicspath{{figs/}{figs/sub/}{imagesX/}}\n\\includegraphics{figs/a.png}\n\\includegraphics{b.png}\n\\input{figs/notes}');
        expect(renameDirs(['images/', 'imagesX/'], rename)).toEqual(['figs/', 'imagesX/']);
    });

    it('renames \\input and \\include of a LaTeX file, with or without .tex', () => {
        const rename: ReferenceRename = { oldPath: 'chapters/intro.tex', newPath: 'chapters/Mở đầu.tex', target: 'tex' };
        const source = '\\input{chapters/intro}\n\\include{chapters/intro}\n\\input{chapters/intro.tex}\n\\includegraphics{chapters/intro}';

        expect(run(source, rename))
            .toBe('\\input{chapters/Mở đầu}\n\\include{chapters/Mở đầu}\n\\input{chapters/Mở đầu.tex}\n\\includegraphics{chapters/intro}');
    });

    it('renames a bibliography in \\bibliography lists and \\addbibresource', () => {
        const rename: ReferenceRename = { oldPath: 'refs.bib', newPath: 'thamkhao.bib', target: 'bib' };
        const source = '\\bibliographystyle{plain}\n\\bibliography{other, refs}\n\\addbibresource[label=x]{refs.bib}';

        expect(run(source, rename))
            .toBe('\\bibliographystyle{plain}\n\\bibliography{other, thamkhao}\n\\addbibresource[label=x]{thamkhao.bib}');
    });

    it('decides which references follow a renamed node', () => {
        expect(referenceTargetOf({ type: 'asset', name: 'a.png' })).toBe('graphics');
        expect(referenceTargetOf({ type: 'file', name: 'intro.TEX' })).toBe('tex');
        expect(referenceTargetOf({ type: 'file', name: 'refs.bib' })).toBe('bib');
        expect(referenceTargetOf({ type: 'folder', name: 'images' })).toBe('folder');
        expect(referenceTargetOf({ type: 'file', name: 'style.sty' })).toBeNull();
    });

    it('locates references for highlighting', () => {
        const source = 'x \\includegraphics[scale=2]{chart.png} y';
        const [range] = referenceRanges(source, 'chart.png', 'graphics');

        expect(source.slice(range.from, range.to)).toBe('chart.png');
    });
});
