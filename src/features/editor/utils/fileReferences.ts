/** One text replacement, in positions of the source it was computed on. */
export interface PathEdit {
    from: number;
    to: number;
    insert: string;
}

/** What a reference points at: an image, a LaTeX file, or a bibliography. */
export type ReferenceKind = 'graphics' | 'tex' | 'bib';

/** A renamed file of one kind, or a folder, which carries every kind inside it. */
export interface ReferenceRename {
    oldPath: string;
    newPath: string;
    target: ReferenceKind | 'folder';
}

/** Which references follow a renamed node, or null when none do. */
export const referenceTargetOf = (node: { type: string; name: string }): ReferenceRename['target'] | null => {
    if (node.type === 'folder') return 'folder';
    if (node.type === 'asset') return 'graphics';
    if (node.type === 'file' && /\.tex$/i.test(node.name)) return 'tex';
    if (node.type === 'file' && /\.bib$/i.test(node.name)) return 'bib';
    return null;
};

interface Span {
    kind: ReferenceKind | 'dir';
    from: number;
    to: number;
    text: string;
}

/** A command's arguments, each with the position of its trimmed text. */
const COMMANDS: { kind: ReferenceKind | 'dir'; pattern: RegExp; list?: 'comma' | 'braces' }[] = [
    { kind: 'graphics', pattern: /\\includegraphics\*?\s*(?:\[[^\]]*\]\s*)?\{([^}]*)\}/g },
    // `\include{` is followed by a brace, so `\includegraphics` never matches here.
    { kind: 'tex', pattern: /\\(?:input|include)\s*\{([^}]*)\}/g },
    // Likewise `\bibliographystyle{` does not match `\bibliography\s*{`.
    { kind: 'bib', pattern: /\\bibliography\s*\{([^}]*)\}/g, list: 'comma' },
    { kind: 'bib', pattern: /\\addbibresource\s*(?:\[[^\]]*\]\s*)?\{([^}]*)\}/g },
    { kind: 'dir', pattern: /\\graphicspath\s*\{((?:\s*\{[^{}]*\})+)\s*\}/g, list: 'braces' },
];

function* argumentSpans(source: string): Generator<Span> {
    for (const { kind, pattern, list } of COMMANDS) {
        for (const match of source.matchAll(pattern)) {
            const body = match[1];
            // The captured body ends right before the command's closing brace.
            const bodyStart = (match.index ?? 0) + match[0].length - 1 - body.length;
            const parts: { raw: string; offset: number }[] = list === 'comma'
                ? Array.from(body.matchAll(/[^,]+/g), (item) => ({ raw: item[0], offset: item.index ?? 0 }))
                : list === 'braces'
                    ? Array.from(body.matchAll(/\{([^{}]*)\}/g), (entry) => ({ raw: entry[1], offset: (entry.index ?? 0) + 1 }))
                    : [{ raw: body, offset: 0 }];

            for (const { raw, offset } of parts) {
                const text = raw.trim();
                if (!text) continue;
                const from = bodyStart + offset + raw.indexOf(text);
                yield { kind, from, to: from + text.length, text };
            }
        }
    }
}

const withoutExtension = (path: string) => {
    const slash = path.lastIndexOf('/');
    const dot = path.lastIndexOf('.');
    return dot > slash + 1 ? path.slice(0, dot) : path;
};

const splitDotSlash = (text: string) =>
    text.startsWith('./') ? { prefix: './', path: text.slice(2) } : { prefix: '', path: text };

/** Folders named by `\graphicspath` in any of the sources, as `dir/` from the root. */
export const graphicsDirs = (sources: string[]) => {
    const dirs = new Set<string>();
    for (const source of sources) {
        for (const span of argumentSpans(source)) {
            if (span.kind === 'dir') {
                const { path } = splitDotSlash(span.text);
                dirs.add(path.endsWith('/') ? path : `${path}/`);
            }
        }
    }
    return Array.from(dirs);
};

const isInside = (path: string, folder: string) => path === folder || path.startsWith(`${folder}/`);

/** The new full path, or null when `full` is not the renamed file or inside the renamed folder. */
const renamedFull = (full: string, rename: ReferenceRename) => {
    if (rename.target === 'folder') {
        return full.startsWith(`${rename.oldPath}/`) ? rename.newPath + full.slice(rename.oldPath.length) : null;
    }
    if (full === rename.oldPath) {
        return rename.newPath;
    }
    // graphicx, \input and BibTeX all add a missing extension themselves.
    const bareOld = withoutExtension(rename.oldPath);
    return bareOld !== rename.oldPath && full === bareOld ? withoutExtension(rename.newPath) : null;
};

/** How a reference should read after the rename, or null when it is unaffected. */
const rewrite = (span: Span, rename: ReferenceRename, dirs: string[]) => {
    const { prefix, path } = splitDotSlash(span.text);

    if (span.kind === 'dir') {
        return rename.target === 'folder' && isInside(path.replace(/\/$/, ''), rename.oldPath)
            ? prefix + rename.newPath + path.slice(rename.oldPath.length)
            : null;
    }
    if (rename.target !== 'folder' && rename.target !== span.kind) {
        return null;
    }

    // LaTeX looks beside the main file first, then in each \graphicspath folder.
    const bases = span.kind === 'graphics' ? ['', ...dirs] : [''];
    for (const base of bases) {
        const next = renamedFull(base + path, rename);
        if (next === null) continue;
        if (!base) return prefix + next;
        // A \graphicspath folder that is itself renamed is rewritten instead.
        if (rename.target === 'folder' && isInside(base.replace(/\/$/, ''), rename.oldPath)) return null;
        return prefix + (next.startsWith(base) ? next.slice(base.length) : next);
    }
    return null;
};

/**
 * Edits that keep references pointing at a renamed file or folder. Paths are
 * from the project root, as the backend reports them; image paths may also be
 * relative to a `\graphicspath` folder listed in `dirs`.
 */
export const referenceEdits = (source: string, rename: ReferenceRename, dirs: string[] = []): PathEdit[] => {
    const edits: PathEdit[] = [];
    for (const span of argumentSpans(source)) {
        const insert = rewrite(span, rename, dirs);
        if (insert !== null) {
            edits.push({ from: span.from, to: span.to, insert });
        }
    }
    return edits.sort((first, second) => first.from - second.from);
};

/** Where a file or folder is referenced, e.g. to highlight it. */
export const referenceRanges = (source: string, path: string, target: ReferenceRename['target'], dirs: string[] = []) =>
    referenceEdits(source, { oldPath: path, newPath: path, target }, dirs).map(({ from, to }) => ({ from, to }));

/** `\graphicspath` folders as they read after the rename. */
export const renameDirs = (dirs: string[], rename: ReferenceRename) =>
    rename.target === 'folder'
        ? dirs.map((dir) => (isInside(dir.replace(/\/$/, ''), rename.oldPath) ? rename.newPath + dir.slice(rename.oldPath.length) : dir))
        : dirs;

/** The source with the edits applied; they must not overlap. */
export const applyEdits = (source: string, edits: PathEdit[]) =>
    [...edits]
        .sort((first, second) => second.from - first.from)
        .reduce((text, edit) => text.slice(0, edit.from) + edit.insert + text.slice(edit.to), source);
