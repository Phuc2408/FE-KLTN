'use client';
import { useMemo } from 'react';
import { OutlineItem } from '../types/editor.type';

export function useOutline(code: string) {
    return useMemo(() => {
        const lines = code.split('\n');
        const items: OutlineItem[] = [];
        const regex = /\\(section|subsection|subsubsection)\{(.+?)\}/;

        lines.forEach((line, index) => {
            const match = line.match(regex);
            if (match) {
                items.push({
                    id: index,
                    type: match[1] as any,
                    title: match[2],
                    lineNumber: index + 1
                });
            }
        });
        return items;
    }, [code]);
}