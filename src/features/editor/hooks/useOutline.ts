'use client';

import { useDeferredValue, useMemo } from 'react';
import { OutlineItem } from '../types/editor.type';

const HEADING = /\\(section|subsection|subsubsection)\{(.+?)\}/;

// Control characters, written as escapes so they stay visible in the source.
// Neither can occur in LaTeX source text, so they are safe delimiters.
const FIELD = '\u0001';
const RECORD = '\u0000';

/** Scans the document into a flat key: "line␁type␁title␀line␁type␁title…". */
const buildOutlineKey = (code: string) => {
    const records: string[] = [];

    code.split('\n').forEach((line, index) => {
        const match = line.match(HEADING);
        if (match) {
            records.push(`${index + 1}${FIELD}${match[1]}${FIELD}${match[2]}`);
        }
    });

    return records.join(RECORD);
};

/**
 * Parses \section headings out of the document.
 *
 * Two things keep this off the typing hot path:
 *  - `useDeferredValue` lets React run the scan at low priority, so a keystroke
 *    is never blocked by it.
 *  - The scan produces a plain string key, and the item array is memoised on
 *    that key. Editing body text leaves the key untouched, so the array keeps
 *    the same identity and memoised consumers skip re-rendering entirely.
 */
export function useOutline(code: string) {
    const deferredCode = useDeferredValue(code);
    const outlineKey = useMemo(() => buildOutlineKey(deferredCode), [deferredCode]);

    return useMemo<OutlineItem[]>(() => {
        if (!outlineKey) {
            return [];
        }

        return outlineKey.split(RECORD).map((record) => {
            const [lineNumber, type, title] = record.split(FIELD);
            return {
                id: Number(lineNumber),
                type: type as OutlineItem['type'],
                title,
                lineNumber: Number(lineNumber),
            };
        });
    }, [outlineKey]);
}
