import { describe, expect, it } from 'vitest';
import { chunkProse, extractProse, isSafeSlice, lineAt, toSourceRange } from './latexProse';

const SOURCE = String.raw`\documentclass{article}
\usepackage{amsmath}
\title{A Paper}
\begin{document}
\maketitle
\section{Introduction}
In this paper we basically try to show that our method is way better.
It uses attention as in \cite{vaswani2017} and reaches $F_1 = 0.9$ on the test set.

% a comment line about the next part
\begin{equation}
  E = mc^2 . This is not prose at all
\end{equation}
\noindent The second paragraph explains the results in some detail. % note to self
This line follows a comment and starts again here.

\begin{itemize}
  \item The first item is a short claim about data.
  \item[(b)] The second item is another claim about models.
\end{itemize}
\begin{figure}[t]
  \caption{A caption that is not running prose here.}
\end{figure}
\[
  x = y . Display math that should never be sent
\]
Costs are 5\% lower than before for every single run.
\end{document}
This text after the end of the document is ignored.`;

describe('LaTeX prose extraction', () => {
    const paragraphs = extractProse(SOURCE);
    const texts = paragraphs.map((p) => p.text);

    it('keeps only running prose, each paragraph a verbatim slice of the source', () => {
        expect(texts).toEqual([
            'In this paper we basically try to show that our method is way better.\nIt uses attention as in \\cite{vaswani2017} and reaches $F_1 = 0.9$ on the test set.',
            'The second paragraph explains the results in some detail.',
            'This line follows a comment and starts again here.',
            'The first item is a short claim about data.',
            'The second item is another claim about models.',
            'Costs are 5\\% lower than before for every single run.',
        ]);
        for (const p of paragraphs) expect(SOURCE.slice(p.sourceStart, p.sourceStart + p.text.length)).toBe(p.text);
        expect(texts.join(' ')).not.toMatch(/mc\^2|Display math|caption|ignored|A Paper|Introduction/);
    });

    it('maps a sentence of a chunk back to its place in the source', () => {
        const [chunk] = chunkProse(paragraphs);
        expect(chunk.text.split('\n\n')).toHaveLength(6);
        const sentence = 'The first item is a short claim about data.';
        const start = chunk.text.indexOf(sentence);
        const range = toSourceRange(chunk, start, start + sentence.length);
        expect(range && SOURCE.slice(range.start, range.end)).toBe(sentence);
        expect(range && lineAt(SOURCE, range.start)).toBe(18);
        expect(toSourceRange(chunk, start - 5, start + 5)).toBeNull();     // crosses the blank line between paragraphs
    });

    it('splits long documents into chunks under the limit', () => {
        const many = Array.from({ length: 30 }, (_, i) => ({ sourceStart: i * 100, text: `Sentence number ${i} is long enough here. `.repeat(10) }));
        const chunks = chunkProse(many, 2000);
        expect(chunks.length).toBeGreaterThan(1);
        expect(chunks.every((c) => c.text.length <= 2000)).toBe(true);
        expect(chunks.flatMap((c) => c.parts).length).toBe(30);
    });

    it('treats plain text as prose and flags unsafe slices', () => {
        expect(extractProse('One plain paragraph with words.\n\nAnother plain paragraph here.').map((p) => p.text)).toEqual([
            'One plain paragraph with words.', 'Another plain paragraph here.',
        ]);
        expect(isSafeSlice('Reaches $F_1$ on \\cite{a}.')).toBe(true);
        expect(isSafeSlice('Reaches $F_1 on the test.')).toBe(false);
        expect(isSafeSlice('Costs 5\\$ less {here.')).toBe(false);
    });
});
