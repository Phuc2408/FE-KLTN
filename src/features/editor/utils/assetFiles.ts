import { translate, type MessageValues } from "@/lib/i18n/translate";

/** Mirrors the backend's per-asset limit, so a large file is refused before it is sent. */
export const MAX_ASSET_BYTES = 10 * 1024 * 1024;

/** What the upload buttons accept: `image/*,.pdf,.eps`. */
export const ASSET_ACCEPT = 'image/*,.pdf,.eps';

const extensionOf = (name: string) => name.slice(name.lastIndexOf('.') + 1).toLowerCase();

/** Files the project can store as assets, the same set the upload buttons accept. */
export const isUploadableAsset = (file: File) =>
    file.type.startsWith('image/') || ['pdf', 'eps'].includes(extensionOf(file.name));

/** Formats pdfLaTeX's `\includegraphics` can place; GIF, SVG or WebP would fail to compile. */
export const isLatexGraphicName = (name: string) =>
    ['png', 'jpg', 'jpeg', 'pdf', 'eps'].includes(extensionOf(name));

export const isLatexGraphic = (file: File) => isLatexGraphicName(file.name);

/** Carries a project asset's path while it is dragged from the file tree. */
export const PROJECT_ASSET_TYPE = 'application/x-latex-project-asset';

/** True while the user drags files from the computer rather than text or a tree row. */
export const hasDraggedFiles = (dataTransfer: DataTransfer | null) =>
    Boolean(dataTransfer && Array.from(dataTransfer.types).includes('Files'));

/** True while an asset is dragged from the project's file tree. */
export const hasDraggedAsset = (dataTransfer: DataTransfer | null) =>
    Boolean(dataTransfer && Array.from(dataTransfer.types).includes(PROJECT_ASSET_TYPE));

const GRAPHICX = /\\usepackage(?:\[[^\]]*\])?\{[^}]*\bgraphicx\b[^}]*\}/;
const DOCUMENT_CLASS = /\\documentclass(?:\[[^\]]*\])?\{[^}]+\}/;

/**
 * Where `\usepackage{graphicx}` must be inserted, or null when nothing is needed.
 *
 * Only a document with its own `\documentclass` gets the package. A chapter pulled
 * in with `\input` has no preamble, and a `\usepackage` there fails to compile.
 */
export const graphicxInsertion = (source: string): { at: number; text: string } | null => {
    if (GRAPHICX.test(source)) {
        return null;
    }

    const documentClass = DOCUMENT_CLASS.exec(source);
    if (!documentClass) {
        return null;
    }

    return { at: documentClass.index + documentClass[0].length, text: '\n\\usepackage{graphicx}' };
};

/** The source with `\usepackage{graphicx}` added when it needs it. */
export const ensureGraphicxPackage = (source: string) => {
    const insertion = graphicxInsertion(source);
    return insertion
        ? source.slice(0, insertion.at) + insertion.text + source.slice(insertion.at)
        : source;
};

/**
 * Moves an insertion point into the document body. A figure after `\end{document}`
 * never reaches the PDF, and one in the preamble does not compile, so a drop below
 * the last line goes just before `\end{document}` and one in the preamble just
 * after `\begin{document}`. A chapter without these markers is left as is.
 */
export const clampToDocumentBody = (source: string, at: number) => {
    const end = source.lastIndexOf('\\end{document}');
    if (end !== -1 && at > end) {
        return end;
    }

    const begin = /\\begin\{document\}/.exec(source);
    const bodyStart = begin ? begin.index + begin[0].length : -1;
    if (begin && at < bodyStart) {
        return bodyStart;
    }
    return at;
};

/** A label key LaTeX accepts, derived from the file name. */
const labelFor = (path: string) => {
    const base = path.slice(path.lastIndexOf('/') + 1).replace(/\.[^.]+$/, '');
    const key = base
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return `fig:${key || 'image'}`;
};

/**
 * A figure for an uploaded image. The caption is left empty so the inserted text
 * compiles whatever the file is called: an underscore in a caption would not.
 */
export const figureSnippet = (path: string, label = labelFor(path)) =>
    [
        '\\begin{figure}[htbp]',
        '  \\centering',
        `  \\includegraphics[width=0.8\\linewidth]{${path}}`,
        '  \\caption{}',
        `  \\label{${label}}`,
        '\\end{figure}',
    ].join('\n');

/**
 * Figures for several images, numbering a label that the document, or an earlier
 * figure in the same batch, already uses: LaTeX warns about a label defined twice.
 */
export const figureSnippets = (paths: string[], source: string) => {
    const taken = new Set(Array.from(source.matchAll(/\\label\{([^}]*)\}/g), (match) => match[1]));
    return paths
        .map((path) => {
            const base = labelFor(path);
            let label = base;
            for (let suffix = 2; taken.has(label); suffix += 1) {
                label = `${base}-${suffix}`;
            }
            taken.add(label);
            return figureSnippet(path, label);
        })
        .join('\n\n');
};

/** A message for a failed upload, in the words the user needs to fix it. */
export const uploadErrorMessage = (
    error: unknown,
    fileName: string,
    t: (text: string, values?: MessageValues) => string = (text, values) => translate('en', text, values),
) => {
    // The HTTP client rejects with the contract's `{ code, message }` body.
    const code = (error as { code?: string } | null)?.code;

    if (code === 'NODE_NAME_CONFLICT') {
        return t("A file named “{name}” already exists in this folder. Rename the file and try again.", { name: fileName });
    }
    if (code === 'UPLOAD_TOO_LARGE') {
        return t("“{name}” is larger than 10 MB.", { name: fileName });
    }
    return t("Could not upload “{name}”.", { name: fileName });
};
