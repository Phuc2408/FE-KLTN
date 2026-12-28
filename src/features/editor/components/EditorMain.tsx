'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Image from 'next/image';
import { FileText } from 'lucide-react';
import {
    CONFERENCE_REVIEW_ENABLED,
    RESEARCH_ASSISTANT_ENABLED,
    SHARING_ENABLED,
    SUPPORTS_PROJECT_ACTIONS,
} from '@/lib/capabilities';
import { pdfFileName } from '@/lib/format';
import { projectPermissions } from '@/lib/permissions';
import { projectService } from '@/features/projects/services/project.service';
import { ShareProjectDialog } from '@/features/sharing';
import { useCollaboration } from '@/features/collaboration';
import { useAiDetector } from '@/features/ai/hooks/useAiDetector';
import { useAcademicMarksStore } from '@/stores/useAcademicMarksStore';
import { useEditorLayout } from '../hooks/useEditor';
import { useCompiler } from '../hooks/useCompiler';
import { DELETE_UNDO_MS, useFileActionUndo } from '../hooks/useFileActionUndo';
import { useOutline } from '../hooks/useOutline';
import { useProject } from '../hooks/useProject';
import { useProjectSourceSnapshot } from '../hooks/useProjectSourceSnapshot';
import { editorService } from '../services/editor.service';
import {
    ensureGraphicxPackage,
    hasDraggedFiles,
    isLatexGraphic,
    isUploadableAsset,
    MAX_ASSET_BYTES,
    uploadErrorMessage,
} from '../utils/assetFiles';
import { findFileByPath, getAncestorIds, getNodePath } from '../utils/buildFileTree';
import {
    applyEdits,
    graphicsDirs,
    referenceEdits,
    referenceTargetOf,
    renameDirs,
    type ReferenceRename,
} from '../utils/fileReferences';
import { suggestLatexFix, type LatexFix } from '../utils/latexQuickFix';
import type { LatexLogEntry } from '../utils/parseLatexLog';
import { saveBeforeCompile } from '../utils/saveBeforeCompile';
import { FileContentResponse, ProjectNode } from '../types/editor.type';

import Header from './Header';
import Sidebar, { SidebarRail } from './Sidebar';
import CodeEditor, { type CodeEditorHandle, type ReferenceTarget } from './CodeEditor';
import CompileLogPanel from './CompileLogPanel';
import EditorNotice, { EditorNoticeData } from './EditorNotice';
import PreviewPane, { PreviewTab } from './PreviewPane';
import { msg, useT } from '@/lib/i18n';

interface EditorMainProps {
    projectId: string;
}

class PdfCompilationError extends Error {
    constructor() {
        super(msg("Could not build the PDF to scan. Check the compile errors and try again."));
    }
}

/** Ctrl+Z here belongs to the field or the text editor, not to file actions. */
const isTextInput = (target: EventTarget | null) =>
    target instanceof Element &&
    Boolean(target.closest('input, textarea, select, [contenteditable="true"], .cm-editor'));

/** The `images` folder when the project has one; uploads that insert a figure go there. */
const imagesFolderId = (tree: ProjectNode[]) => tree.find(
    (node) => node.type === 'folder' && node.name.toLowerCase() === 'images'
)?.id;

/** Splits dropped files into those to upload and a message for each refused one. */
const screenFiles = (
    files: File[],
    accepts: (file: File) => boolean,
    refusal: (file: File) => string,
    tooLarge: (file: File) => string,
) => {
    const accepted: File[] = [];
    const refused: string[] = [];
    files.forEach((file) => {
        if (!accepts(file)) {
            refused.push(refusal(file));
        } else if (file.size > MAX_ASSET_BYTES) {
            refused.push(tooLarge(file));
        } else {
            accepted.push(file);
        }
    });
    return { accepted, refused };
};

const insertSnippetBeforeEndDocument = (latexContent: string, snippet: string) => {
    const endDocumentRegex = /\\end\{document\}/;
    if (endDocumentRegex.test(latexContent)) {
        return latexContent.replace(endDocumentRegex, `${snippet}\n\\end{document}`);
    }

    const prefix = latexContent.endsWith('\n') || latexContent.length === 0 ? '' : '\n';
    return `${latexContent}${prefix}${snippet}\n`;
};

/** Applies only the changed middle range so concurrent Yjs edits remain mergeable. */
const replaceSharedText = (text: import('yjs').Text, previous: string, next: string) => {
    if (previous === next) {
        return;
    }

    let prefixLength = 0;
    const sharedLength = Math.min(previous.length, next.length);
    while (prefixLength < sharedLength && previous[prefixLength] === next[prefixLength]) {
        prefixLength += 1;
    }

    let suffixLength = 0;
    while (
        suffixLength < sharedLength - prefixLength &&
        previous[previous.length - 1 - suffixLength] === next[next.length - 1 - suffixLength]
    ) {
        suffixLength += 1;
    }

    const deleteLength = previous.length - prefixLength - suffixLength;
    const inserted = next.slice(prefixLength, next.length - suffixLength);

    text.doc?.transact(() => {
        if (deleteLength > 0) {
            text.delete(prefixLength, deleteLength);
        }
        if (inserted) {
            text.insert(prefixLength, inserted);
        }
    }, 'editor-command');
};

export default function EditorMain({ projectId }: EditorMainProps) {
    const { t } = useT();
    const { projectName, fileTree, mainFile, mainNodeId, currentUserRole, loading, refreshProject } =
        useProject(projectId);

    const [editedCode, setEditedCode] = useState<string | null>(null);
    const fileTreeRef = useRef(fileTree);
    const [isUploadingAsset, setIsUploadingAsset] = useState(false);
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
    const [selectedFile, setSelectedFile] = useState<FileContentResponse | null>(null);
    const [assetPreviewCandidates, setAssetPreviewCandidates] = useState<string[]>([]);
    const [assetPreviewIndex, setAssetPreviewIndex] = useState(0);
    const [uploadedAssetPreviewMap, setUploadedAssetPreviewMap] = useState<Record<string, string>>({});
    const [gotoLine, setGotoLine] = useState<{ nodeId: string | null; line: number; nonce: number } | null>(null);
    const [previewTab, setPreviewTab] = useState<PreviewTab>('pdf');

    // A click on a sentence the academic reviewer highlighted opens the assistant, where its suggestion is.
    useEffect(() => useAcademicMarksStore.subscribe((state, previous) => {
        if (state.picked && state.picked !== previous.picked) setPreviewTab('assistant');
    }), []);
    useEffect(() => useAcademicMarksStore.getState().setOpenNode(selectedNodeId), [selectedNodeId]);

    // A card about a sentence of another file opens that file; its editor then shows the sentence.
    useEffect(() => useAcademicMarksStore.subscribe((state, previous) => {
        if (
            state.reveal && state.reveal !== previous.reveal && state.nodeId && state.nodeId !== state.openNodeId
            && fileTreeRef.current.some((node) => node.id === state.nodeId)
        ) {
            setGotoLine(null);
            setSelectedNodeId(state.nodeId);
        }
    }), []);
    const [selectedText, setSelectedText] = useState('');
    const [isShareOpen, setIsShareOpen] = useState(false);
    const [aiScope, setAiScope] = useState<'file' | 'project'>('file');
    const [notice, setNotice] = useState<EditorNoticeData | null>(null);
    const uploadedAssetPreviewMapRef = useRef<Record<string, string>>({});
    const fileUndo = useFileActionUndo();
    const { hiddenIds } = fileUndo;

    const showNotice = useCallback((next: Omit<EditorNoticeData, 'id'>) => {
        setNotice({ ...next, id: Date.now() });
    }, []);
    const dismissNotice = useCallback(() => setNotice(null), []);
    const showDropProblem = useCallback(
        (text: string) => showNotice({ tone: 'error', text }),
        [showNotice]
    );

    /** The tree without nodes deleted moments ago, whose delete can still be undone. */
    const visibleFileTree = useMemo(() => {
        if (hiddenIds.size === 0) {
            return fileTree;
        }
        return fileTree.filter((node) =>
            !hiddenIds.has(node.id) && !getAncestorIds(fileTree, node.id).some((id) => hiddenIds.has(id))
        );
    }, [fileTree, hiddenIds]);

    useEffect(() => {
        uploadedAssetPreviewMapRef.current = uploadedAssetPreviewMap;
    }, [uploadedAssetPreviewMap]);

    const layout = useEditorLayout();
    const compiler = useCompiler(projectId, mainNodeId, mainFile?.pdfUrl || null);
    const selectedNode = fileTree.find((node) => node.id === selectedNodeId) || null;
    const collaboration = useCollaboration(
        projectId,
        selectedNode?.type === 'file' ? selectedNode.id : null
    );
    const code = collaboration.enabled
        ? collaboration.content
        : editedCode ?? selectedFile?.content ?? '';
    const fileAi = useAiDetector(projectId, selectedNodeId, code);
    const loadedNodeId = selectedNode?.type === 'file' && (
        collaboration.enabled ? Boolean(collaboration.binding) : selectedFile?.nodeId === selectedNodeId
    ) ? selectedNodeId : null;
    /** Whether the open file's text is in the editor, so that its line numbers mean something. */
    const isTextShown = Boolean(loadedNodeId) && (
        !collaboration.enabled || collaboration.canEdit
        || collaboration.status === 'synced' || collaboration.status === 'syncing'
    );
    const projectSnapshot = useProjectSourceSnapshot(projectId, fileTree, mainNodeId, loadedNodeId, code);
    const documentAi = useAiDetector(projectId, null, projectSnapshot);
    const ai = aiScope === 'project' ? documentAi : fileAi;
    const outlineData = useOutline(selectedNode?.type === 'file' ? code : '');
    const assetPreviewUrl = assetPreviewCandidates[assetPreviewIndex] || null;
    const permissions = projectPermissions(currentUserRole);
    const canEditProject = permissions.canEdit;
    const canCompile = canEditProject && !ai.isScanning && (
        !collaboration.enabled || collaboration.status === 'synced' || collaboration.status === 'syncing'
    );
    const handleOpenSharing = useCallback(() => setIsShareOpen(true), []);
    const handleCloseSharing = useCallback(() => setIsShareOpen(false), []);

    /**
     * Latest-value refs. Handlers read these instead of closing over state that
     * changes on every keystroke, which is what lets them stay referentially
     * stable — and that in turn lets the memoised panels skip re-rendering
     * while the user types.
     */
    const codeRef = useRef(code);
    const mainFileRef = useRef(mainFile);
    const mainNodeIdRef = useRef(mainNodeId);
    const selectedFileRef = useRef(selectedFile);
    const selectedNodeIdRef = useRef(selectedNodeId);
    const selectedTextRef = useRef(selectedText);
    const compileRef = useRef(compiler.compilePdf);
    const manualCompileInFlightRef = useRef(false);
    const collaborationRef = useRef(collaboration);
    const flushDeletesRef = useRef(fileUndo.flush);
    const editorHandleRef = useRef<CodeEditorHandle>(null);
    /** Renamed paths whose references changed in a closed file, to highlight when it opens. */
    const pendingFlashesRef = useRef(new Map<string, ReferenceTarget[]>());

    flushDeletesRef.current = fileUndo.flush;
    compileRef.current = compiler.compilePdf;
    collaborationRef.current = collaboration;
    codeRef.current = code;
    fileTreeRef.current = fileTree;
    mainFileRef.current = mainFile;
    mainNodeIdRef.current = mainNodeId;
    selectedFileRef.current = selectedFile;
    selectedNodeIdRef.current = selectedNodeId;
    selectedTextRef.current = selectedText;

    const getAssetPreviewCandidates = useCallback((node: ProjectNode) => {
        const baseApiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
        const baseGatewayUrl = baseApiUrl.endsWith('/api') ? baseApiUrl.slice(0, -4) : baseApiUrl;
        const uploadedPreviewUrl = uploadedAssetPreviewMap[node.id];

        const candidates = [
            uploadedPreviewUrl,
            node.assetUrl,
            node.url,
            node.path ? `${baseGatewayUrl}/${node.path}` : undefined,
        ].filter((item): item is string => Boolean(item));

        return Array.from(new Set(candidates));
    }, [uploadedAssetPreviewMap]);

    useEffect(() => {
        if (!selectedNodeId && mainNodeId && visibleFileTree.some((node) => node.id === mainNodeId)) {
            setSelectedNodeId(mainNodeId);
        }
    }, [selectedNodeId, mainNodeId, visibleFileTree]);

    // A file dropped just outside a drop zone would otherwise make the browser
    // open it in place of the editor.
    useEffect(() => {
        const keepPage = (event: DragEvent) => {
            if (hasDraggedFiles(event.dataTransfer)) {
                event.preventDefault();
            }
        };
        window.addEventListener('dragover', keepPage);
        window.addEventListener('drop', keepPage);
        return () => {
            window.removeEventListener('dragover', keepPage);
            window.removeEventListener('drop', keepPage);
        };
    }, []);

    const selectedNodeType = selectedNode?.type ?? null;

    /**
     * Loads a text file when a different one is opened. Keyed on the node's id
     * rather than the node object: every tree refresh (after an upload, a rename…)
     * builds new node objects, and reloading then would replace edits the autosave
     * has not sent yet — such as a figure just inserted for a dropped image.
     */
    useEffect(() => {
        if (!selectedNodeId || selectedNodeType !== 'file') {
            return;
        }

        let isActive = true;

        editorService.getFileContent(projectId, selectedNodeId)
            .then((file) => {
                if (!isActive) {
                    return;
                }

                setSelectedFile(file);
                setEditedCode(null);
                setAssetPreviewCandidates([]);
                setAssetPreviewIndex(0);
            })
            .catch((error) => console.error("Failed to load selected file:", error));

        return () => {
            isActive = false;
        };
    }, [projectId, selectedNodeId, selectedNodeType, t]);

    // Once a file whose image references were updated while closed is shown,
    // highlight them. The editor applied the loaded text in its own effect,
    // which runs before this one.
    const shownFileId = selectedFile?.nodeId === selectedNodeId ? selectedNodeId : null;
    useEffect(() => {
        const pending = shownFileId ? pendingFlashesRef.current.get(shownFileId) : undefined;
        if (!shownFileId || !pending) {
            return;
        }
        pendingFlashesRef.current.delete(shownFileId);
        editorHandleRef.current?.flashReferences(pending);
    }, [shownFileId]);

    useEffect(() => {
        if (!selectedNode || selectedNode.type === 'file') {
            return;
        }

        let isActive = true;

        const loadSelectedContent = async () => {
            if (selectedNode.type === 'asset') {
                setSelectedFile(null);
                setEditedCode(null);

                if (!uploadedAssetPreviewMapRef.current[selectedNode.id]) {
                    try {
                        const fetchedPreviewUrl = await editorService.getAssetBlobPreviewUrl(
                            projectId,
                            selectedNode.id
                        );

                        if (!isActive) {
                            URL.revokeObjectURL(fetchedPreviewUrl);
                            return;
                        }

                        setUploadedAssetPreviewMap((previousMap) => {
                            if (previousMap[selectedNode.id]) {
                                URL.revokeObjectURL(fetchedPreviewUrl);
                                return previousMap;
                            }

                            return {
                                ...previousMap,
                                [selectedNode.id]: fetchedPreviewUrl,
                            };
                        });
                    } catch (error) {
                        console.error("Asset preview fetch failed, fallback to direct URLs:", error);
                    }
                }

                setAssetPreviewCandidates(getAssetPreviewCandidates(selectedNode));
                setAssetPreviewIndex(0);
                return;
            }

            setSelectedFile(null);
            setEditedCode(null);
            setAssetPreviewCandidates([]);
            setAssetPreviewIndex(0);
        };

        loadSelectedContent();

        return () => {
            isActive = false;
        };
    }, [projectId, selectedNode, uploadedAssetPreviewMap, getAssetPreviewCandidates, t]);

    useEffect(() => {
        return () => {
            Object.values(uploadedAssetPreviewMapRef.current).forEach((previewUrl) => {
                URL.revokeObjectURL(previewUrl);
            });
        };
    }, []);

    /**
     * Reads the document and the compile action through refs, so the callback
     * keeps one identity for the life of the editor. It is handed to the
     * header, and a new function on every keystroke would re-render the header
     * on every keystroke with it.
     */
    const prepareLatestPdf = useCallback(async (signal?: AbortSignal) => {
        if (!canEditProject) throw new Error(t("You need the owner or editor role to scan the document."));
        if (!mainNodeIdRef.current) throw new Error(t("Choose the main LaTeX file before scanning the whole document."));
        const currentFile = selectedFileRef.current;
        const currentCode = codeRef.current;
        const currentCollaboration = collaborationRef.current;
        const node = fileTreeRef.current.find((entry) => entry.id === selectedNodeIdRef.current);
        if (node?.type === 'file' && currentFile?.nodeId !== node.id) {
            throw new Error(t("The file is still opening. Wait for it to load, then try again."));
        }
        if (currentCollaboration.enabled && !currentCollaboration.canEdit) {
            throw new Error(t("The realtime content has not synced yet. Wait for the connection to come back."));
        }
        // A file deleted moments ago must be gone from the build too.
        await flushDeletesRef.current();
        await saveBeforeCompile(projectId, node?.type === 'file' ? currentFile : null, currentCode,
            currentCollaboration.enabled ? currentCollaboration.flush : undefined, signal);
        signal?.throwIfAborted();
        const url = await compileRef.current();
        signal?.throwIfAborted();
        if (!url) throw new PdfCompilationError();
        return url;
    }, [canEditProject, projectId, t]);

    const reportCompileError = compiler.reportError;
    const handleCompileLatest = useCallback(async () => {
        // Include saving so repeated Ctrl+S presses cannot queue duplicate jobs.
        if (manualCompileInFlightRef.current) return;
        manualCompileInFlightRef.current = true;
        setPreviewTab('pdf');
        try {
            await prepareLatestPdf();
        } catch (error) {
            // compilePdf has already recorded the real TeX log on failure.
            if (!(error instanceof PdfCompilationError)) {
                reportCompileError(error instanceof Error ? error.message : t("Could not save the content before compiling."));
            }
        } finally {
            manualCompileInFlightRef.current = false;
        }
    }, [prepareLatestPdf, reportCompileError, t]);

    useEffect(() => {
        const saveAndCompile = (event: KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 's') return;
            event.preventDefault();
            if (event.repeat || event.isComposing || loading || !mainNodeId || compiler.isCompiling || !canCompile) return;
            void handleCompileLatest();
        };
        window.addEventListener('keydown', saveAndCompile, true);
        return () => window.removeEventListener('keydown', saveAndCompile, true);
    }, [loading, mainNodeId, compiler.isCompiling, canCompile, handleCompileLatest]);

    const canChangeFiles = useCallback(() => {
        const currentCollaboration = collaborationRef.current;
        return Boolean(projectId) && canEditProject
            && (!currentCollaboration.enabled || currentCollaboration.canEdit);
    }, [canEditProject, projectId]);

    /** Uploads one asset and keeps a local preview of it; the caller refreshes the tree. */
    const uploadAssetFile = useCallback(async (file: File, parentId?: string) => {
        const uploaded = await editorService.uploadAsset(projectId, file, parentId);
        const localPreviewUrl = URL.createObjectURL(file);

        setUploadedAssetPreviewMap((previousMap) => {
            const existingUrl = previousMap[uploaded.nodeId];
            if (existingUrl) {
                URL.revokeObjectURL(existingUrl);
            }

            return {
                ...previousMap,
                [uploaded.nodeId]: localPreviewUrl,
            };
        });

        return uploaded;
    }, [projectId]);

    /** Uploads files one after another; resolves to the uploaded paths and a message per failure. */
    const uploadAll = useCallback(async (files: File[], parentId?: string) => {
        const paths: string[] = [];
        const failures: string[] = [];

        setIsUploadingAsset(true);
        try {
            for (const file of files) {
                try {
                    paths.push((await uploadAssetFile(file, parentId)).path);
                } catch (error) {
                    console.error("Asset upload failed:", error);
                    failures.push(uploadErrorMessage(error, file.name, t));
                }
            }
            if (paths.length > 0) {
                await refreshProject();
            }
        } finally {
            setIsUploadingAsset(false);
        }
        return { paths, failures };
    }, [refreshProject, uploadAssetFile, t]);

    const reportUploads = useCallback((uploaded: number, failures: string[], where: string) => {
        if (failures.length === 0) {
            if (uploaded > 0) {
                showNotice({ tone: 'info', text: uploaded === 1 ? t("Uploaded 1 file to {place}.", { place: where }) : t("Uploaded {count} files to {place}.", { count: uploaded, place: where }) });
            }
            return;
        }
        const others = failures.length === 2 ? t("(1 more file failed)") : failures.length > 2 ? t("({count} more files failed)", { count: failures.length - 1 }) : '';
        const done = uploaded === 1 ? t("Uploaded 1 file.") : uploaded > 1 ? t("Uploaded {count} files.", { count: uploaded }) : '';
        showNotice({ tone: 'error', text: [failures[0], others, done].filter(Boolean).join(' ') });
    }, [showNotice, t]);

    /** Files dragged from the computer onto the file tree: upload only, the text is untouched. */
    const handleDropFilesToTree = useCallback(async (files: File[], parentId?: string) => {
        if (!canChangeFiles()) {
            return;
        }

        const { accepted, refused } = screenFiles(
            files,
            isUploadableAsset,
            (file) => t("“{name}” is not an image, PDF or EPS, so it was not uploaded.", { name: file.name }),
            (file) => t("“{name}” is larger than 10 MB.", { name: file.name }),
        );
        const { paths, failures } = accepted.length > 0
            ? await uploadAll(accepted, parentId)
            : { paths: [], failures: [] };

        const folderName = parentId ? fileTreeRef.current.find((node) => node.id === parentId)?.name : null;
        reportUploads(paths.length, [...refused, ...failures], folderName ? t("the “{name}” folder", { name: folderName }) : t("the root folder"));
    }, [canChangeFiles, reportUploads, uploadAll, t]);

    /** Images dropped onto the text; the editor inserts a figure for each path returned. */
    const handleDropImagesToEditor = useCallback(async (files: File[]) => {
        if (!canChangeFiles()) {
            return [];
        }

        const { accepted, refused } = screenFiles(
            files,
            isLatexGraphic,
            (file) => t("pdfLaTeX cannot include “{name}”: only PNG, JPG, PDF or EPS are supported.", { name: file.name }),
            (file) => t("“{name}” is larger than 10 MB.", { name: file.name }),
        );
        const { paths, failures } = accepted.length > 0
            ? await uploadAll(accepted, imagesFolderId(fileTreeRef.current))
            : { paths: [], failures: [] };

        // Success needs no message: the figure appears where the image was dropped.
        if (refused.length > 0 || failures.length > 0) {
            reportUploads(paths.length, [...refused, ...failures], '');
        }
        return paths;
    }, [canChangeFiles, reportUploads, uploadAll, t]);

    const handleUploadAsset = useCallback(async (file: File) => {
        if (!canChangeFiles()) {
            return;
        }

        const currentCollaboration = collaborationRef.current;

        setIsUploadingAsset(true);
        try {
            const uploaded = await uploadAssetFile(file, imagesFolderId(fileTreeRef.current));
            const targetNodeId = selectedFileRef.current?.nodeId ?? mainNodeIdRef.current;

            const currentCode = currentCollaboration.enabled && currentCollaboration.binding
                ? currentCollaboration.binding.text.toString()
                : codeRef.current || mainFileRef.current?.content || '';
            const latexWithGraphicx = ensureGraphicxPackage(currentCode);
            const snippet = `\\includegraphics{${uploaded.path}}`;
            const finalLatex = insertSnippetBeforeEndDocument(latexWithGraphicx, snippet);

            if (currentCollaboration.enabled && currentCollaboration.binding) {
                replaceSharedText(currentCollaboration.binding.text, currentCode, finalLatex);
                await currentCollaboration.flush();
            } else if (targetNodeId) {
                await editorService.updateFileContent(projectId, targetNodeId, finalLatex);
                setEditedCode(finalLatex);
            }

            await refreshProject();
            setSelectedNodeId(uploaded.nodeId);
        } catch (error) {
            console.error("Asset upload failed:", error);
            showNotice({ tone: 'error', text: uploadErrorMessage(error, file.name, t) });
        } finally {
            setIsUploadingAsset(false);
        }
    }, [canChangeFiles, projectId, refreshProject, showNotice, uploadAssetFile, t]);

    // ---------------------------------------------------------- node CRUD

    const handleCreateNode = useCallback(async (
        name: string,
        type: 'file' | 'folder',
        parentId?: string
    ) => {
        if (!canEditProject) return;
        try {
            const created = await editorService.createNode(projectId, name, type, parentId);
            const tree = await refreshProject();

            // The gateway's proto declares an empty response, so fall back to
            // locating the freshly created node by name within its parent.
            const newNodeId =
                created?.nodeId ||
                tree?.find(
                    (node) => node.name === name && (node.parentId || '') === (parentId || '')
                )?.id;

            if (type === 'file' && newNodeId) {
                setSelectedNodeId(newNodeId);
            }
        } catch (error) {
            console.error("Create node failed:", error);
        }
    }, [canEditProject, projectId, refreshProject]);

    const fileUndoLast = fileUndo.undoLast;
    const handleUndoFileAction = useCallback(async () => {
        try {
            const undone = await fileUndoLast();
            if (undone) {
                showNotice({ tone: 'info', text: undone });
            }
        } catch (error) {
            console.error("Undo failed:", error);
            showNotice({ tone: 'error', text: t("This action could not be undone.") });
        }
    }, [fileUndoLast, showNotice, t]);

    // Outside the text, Ctrl+Z undoes the latest file action.
    const canUndoFileAction = fileUndo.canUndo;
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            const isUndo = (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey
                && event.key.toLowerCase() === 'z';
            if (!isUndo || isTextInput(event.target) || !canUndoFileAction()) {
                return;
            }
            event.preventDefault();
            void handleUndoFileAction();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [canUndoFileAction, handleUndoFileAction]);

    const offerUndo = useCallback((text: string, durationMs?: number) => {
        showNotice({
            tone: 'info',
            text,
            action: { label: t("Undo"), run: () => void handleUndoFileAction() },
            undoable: true,
            durationMs,
        });
    }, [handleUndoFileAction, showNotice, t]);

    /**
     * Keeps references to a renamed file or folder pointing at it in every `.tex`
     * file: `\includegraphics`, `\input`/`\include`, `\bibliography`/`\addbibresource`
     * and `\graphicspath`. The open file is changed in the editor, where the edit
     * is highlighted and undoable; the others are changed on the server and
     * highlighted when opened next.
     */
    const syncReferences = useCallback(async (rename: ReferenceRename) => {
        const updated: { name: string; count: number }[] = [];
        const failed: string[] = [];
        const tree = fileTreeRef.current;
        const texFiles = tree.filter((node) => node.type === 'file' && /\.tex$/i.test(node.name));

        const shownId = selectedFileRef.current?.nodeId === selectedNodeIdRef.current ? selectedNodeIdRef.current : null;
        const editor = editorHandleRef.current;
        const editedId = editor && texFiles.some((node) => node.id === shownId) ? shownId : null;

        // \graphicspath is usually set in main.tex but applies to every file it pulls
        // in, so read all of them before deciding what an image path refers to.
        const closed: { node: ProjectNode; file: FileContentResponse }[] = [];
        for (const node of texFiles) {
            if (node.id === editedId) continue;
            try {
                closed.push({ node, file: await editorService.getFileContent(projectId, node.id) });
            } catch (error) {
                console.error("Reading a file for references failed:", error);
                failed.push(node.name);
            }
        }
        const dirs = graphicsDirs([...(editedId ? [codeRef.current] : []), ...closed.map(({ file }) => file.content)]);
        const highlight: ReferenceTarget = { path: rename.newPath, target: rename.target, dirs: renameDirs(dirs, rename) };

        if (editor && editedId) {
            const count = editor.renameReferences(rename, dirs);
            if (count > 0) {
                updated.push({ name: tree.find((node) => node.id === editedId)?.name ?? '', count });
            }
        }

        for (const { node, file } of closed) {
            const edits = referenceEdits(file.content, rename, dirs);
            if (edits.length === 0) continue;
            try {
                await editorService.updateFileContent(projectId, node.id, applyEdits(file.content, edits), file.revision);
                updated.push({ name: node.name, count: edits.length });
                pendingFlashesRef.current.set(node.id, [...(pendingFlashesRef.current.get(node.id) ?? []), highlight]);
            } catch (error) {
                console.error("Updating references failed:", error);
                failed.push(node.name);
            }
        }

        return { updated, failed };
    }, [projectId]);

    const recordUndo = fileUndo.record;
    const handleRenameNode = useCallback(async (nodeId: string, newName: string) => {
        if (!canEditProject) return;
        const node = fileTreeRef.current.find((entry) => entry.id === nodeId);
        const oldName = node?.name;
        const oldPath = getNodePath(fileTreeRef.current, nodeId);
        try {
            await editorService.renameNode(projectId, nodeId, newName);
            await refreshProject();
        } catch (error) {
            console.error("Rename node failed:", error);
            showNotice({
                tone: 'error',
                text: (error as { code?: string } | null)?.code === 'NODE_NAME_CONFLICT'
                    ? t("A file named “{newName}” already exists in this folder.", { newName })
                    : t("Could not rename “{value}”.", { value: oldName ?? newName }),
            });
            return;
        }

        if (!node || !oldName || oldName === newName) {
            return;
        }

        // Images, LaTeX files, bibliographies and folders are referenced by path from the text.
        const target = referenceTargetOf(node);
        const newPath = oldPath && (oldPath.includes('/') ? `${oldPath.slice(0, oldPath.lastIndexOf('/'))}/${newName}` : newName);
        const rename: ReferenceRename | null = target && oldPath && newPath ? { oldPath, newPath, target } : null;
        const { updated, failed } = rename
            ? await syncReferences(rename)
            : { updated: [], failed: [] };

        recordUndo(t("Renamed back to “{oldName}”.", { oldName }), async () => {
            await editorService.renameNode(projectId, nodeId, oldName);
            await refreshProject();
            if (rename) {
                await syncReferences({ oldPath: rename.newPath, newPath: rename.oldPath, target: rename.target });
            }
        });

        const total = updated.reduce((sum, file) => sum + file.count, 0);
        const files = updated.map((file) => file.name).join(', ');
        const synced = total === 1 ? t("Updated 1 reference in {files}.", { files }) : total > 1 ? t("Updated {count} references in {files}.", { count: total, files }) : '';
        const missed = failed.length > 0 ? t("Could not update {files}.", { files: failed.join(', ') }) : '';
        // pdfLaTeX copes with spaces in file names, but BibTeX cannot find such a .bib.
        const bibWarning = target === 'bib' && /\s/.test(newName)
            ? t("Note: BibTeX cannot read a .bib name that contains spaces.")
            : '';
        offerUndo([t("Renamed “{from}” to “{to}”.", { from: oldName, to: newName }), synced, missed, bibWarning].filter(Boolean).join(' '));
    }, [canEditProject, offerUndo, projectId, recordUndo, refreshProject, showNotice, syncReferences, t]);

    const deleteLater = fileUndo.deleteLater;
    const handleDeleteNode = useCallback(async (node: ProjectNode) => {
        if (!canEditProject) return;
        const label = node.type === 'folder' ? t('folder') : t('file');

        // Leave a file that is open in the editor, also when it sits inside a deleted folder.
        const openId = selectedNodeIdRef.current;
        const wasOpen = openId !== null && (
            openId === node.id || getAncestorIds(fileTreeRef.current, openId).includes(node.id)
        );
        if (wasOpen) {
            setSelectedNodeId(null);
            setSelectedFile(null);
            setEditedCode(null);
        }

        deleteLater(node.id, {
            undone: t("Restored the {label} “{name}”.", { label, name: node.name }),
            onRestore: () => {
                if (wasOpen) setSelectedNodeId(openId);
            },
            commit: async () => {
                try {
                    await editorService.deleteNode(projectId, node.id);
                } catch (error) {
                    console.error("Delete node failed:", error);
                    showNotice({ tone: 'error', text: t("Could not delete the {label} “{name}”, so it was kept.", { label, name: node.name }) });
                    throw error;
                }
                await refreshProject();
            },
        });
        offerUndo(t("Deleted the {label} “{name}”.", { label, name: node.name }), DELETE_UNDO_MS);
    }, [canEditProject, deleteLater, offerUndo, projectId, refreshProject, showNotice, t]);

    const handleSetMainEntry = useCallback(async (node: ProjectNode) => {
        if (!canEditProject) return;
        try {
            await projectService.setMainEntry(projectId, node.id);
            await refreshProject();
        } catch (error) {
            console.error("Set main entry failed:", error);
        }
    }, [canEditProject, projectId, refreshProject]);

    const handleRenameProject = useCallback(async (title: string) => {
        await projectService.rename(projectId, title);
        await refreshProject();
    }, [projectId, refreshProject]);

    const handleSelectNode = useCallback((node: ProjectNode) => {
        setGotoLine(null);
        setSelectedNodeId(node.id);
    }, []);

    const handleJumpToLine = useCallback((line: number) => {
        setGotoLine({ nodeId: selectedNodeIdRef.current, line, nonce: Date.now() });
    }, []);

    /** Keyed by path, so typing (which changes neither the tree nor the log) keeps it stable. */
    const logFiles = useMemo(() => new Map(
        [...new Set(compiler.logEntries.map((entry) => entry.file))]
            .map((path) => [path, findFileByPath(visibleFileTree, path)?.id ?? null])
    ), [compiler.logEntries, visibleFileTree]);

    const canOpenLogEntry = useCallback(
        (entry: LatexLogEntry) => Boolean(entry.line && logFiles.get(entry.file)),
        [logFiles]
    );

    /** Opens the file an entry is about, which need not be the one being edited. */
    const handleOpenLogEntry = useCallback((entry: LatexLogEntry) => {
        const nodeId = logFiles.get(entry.file);
        if (!nodeId || !entry.line) return;
        setSelectedNodeId(nodeId);
        setGotoLine({ nodeId, line: entry.line, nonce: Date.now() });
    }, [logFiles]);

    const showCompileLog = compiler.status === 'error' && Boolean(compiler.rawLog);
    const canEditOpenFile = canEditProject && (!collaboration.enabled || collaboration.canEdit);
    /** Fixes for the open file's errors, against its current text: they go once the text is corrected. */
    const logFixes = useMemo(() => {
        const fixes = new Map<number, LatexFix>();
        if (showCompileLog && isTextShown && canEditOpenFile) {
            compiler.logEntries.forEach((entry) => {
                const fix = logFiles.get(entry.file) === selectedNodeId && suggestLatexFix(code, entry);
                if (fix) fixes.set(entry.id, fix);
            });
        }
        return fixes;
    }, [canEditOpenFile, code, compiler.logEntries, isTextShown, logFiles, selectedNodeId, showCompileLog]);

    const handleApplyFix = useCallback(
        (entry: LatexLogEntry) => editorHandleRef.current?.fixError(entry) ?? false,
        []
    );

    const fileDiagnostics = useMemo(
        () => isTextShown
            ? compiler.logEntries.filter((entry) => logFiles.get(entry.file) === selectedNodeId)
            : [],
        [compiler.logEntries, isTextShown, logFiles, selectedNodeId]
    );

    const handleSelectOutline = useCallback(
        (item: { lineNumber: number }) => handleJumpToLine(item.lineNumber),
        [handleJumpToLine]
    );

    // ----------------------------------------------------------------- AI

    const scan = fileAi.scan;
    const resetDocumentAi = documentAi.reset;
    const resetFileAi = fileAi.reset;
    const scanCompiledDocument = documentAi.scanCompiledDocument;
    const isCompiling = compiler.isCompiling;

    const handleScanWholeDocument = useCallback(() => {
        if (!canEditProject || isCompiling) return;
        resetFileAi();
        setAiScope('project');
        setPreviewTab('assistant');
        return scanCompiledDocument(prepareLatestPdf, pdfFileName(projectName));
    }, [canEditProject, isCompiling, resetFileAi, scanCompiledDocument, prepareLatestPdf, projectName]);

    const handleScanDocument = useCallback(() => {
        if (!canEditProject || selectedFileRef.current?.nodeId !== selectedNodeIdRef.current) return;
        resetDocumentAi();
        setAiScope('file');
        setPreviewTab('assistant');
        const name = fileTreeRef.current.find((node) => node.id === selectedNodeIdRef.current)?.name ?? '';
        return scan(codeRef.current, { nodeId: selectedFileRef.current?.nodeId,
            sourceFormat: /\.tex$/i.test(name) ? 'latex' : 'text', sourceSnapshot: codeRef.current });
    }, [scan, canEditProject, resetDocumentAi]);

    const handleScanSelection = useCallback(() => {
        if (!canEditProject || selectedFileRef.current?.nodeId !== selectedNodeIdRef.current
            || !codeRef.current.includes(selectedTextRef.current)) return;
        resetDocumentAi();
        setAiScope('file');
        setPreviewTab('assistant');
        const name = fileTreeRef.current.find((node) => node.id === selectedNodeIdRef.current)?.name ?? '';
        return scan(selectedTextRef.current, {
            nodeId: selectedFileRef.current?.nodeId,
            isSelection: true,
            sourceFormat: /\.tex$/i.test(name) ? 'latex' : 'text', sourceSnapshot: codeRef.current,
        });
    }, [scan, canEditProject, resetDocumentAi]);

    const handleScanText = useCallback((text: string) => {
        if (!canEditProject) return;
        resetDocumentAi();
        setAiScope('file');
        return scan(text, { sourceFormat: 'text' });
    }, [scan, canEditProject, resetDocumentAi]);

    const scanFile = fileAi.scanFile;
    const handleScanFile = useCallback((file: File) => {
        if (!canEditProject) return;
        resetDocumentAi();
        setAiScope('file');
        return scanFile(file);
    }, [scanFile, canEditProject, resetDocumentAi]);

    const handleApplyReplacement = useCallback((original: string, replacement: string) => {
        const currentCollaboration = collaborationRef.current;
        const currentCode = currentCollaboration.enabled && currentCollaboration.binding
            ? currentCollaboration.binding.text.toString()
            : codeRef.current;
        const index = currentCode.indexOf(original);
        if (
            index === -1 ||
            !canEditProject ||
            (currentCollaboration.enabled && !currentCollaboration.canEdit)
        ) {
            return false;
        }

        if (currentCollaboration.enabled && currentCollaboration.binding) {
            const text = currentCollaboration.binding.text;
            text.doc?.transact(() => {
                text.delete(index, original.length);
                text.insert(index, replacement);
            }, 'ai-replacement');
        } else {
            setEditedCode(
                currentCode.slice(0, index) +
                    replacement +
                    currentCode.slice(index + original.length)
            );
        }
        return true;
    }, [canEditProject]);

    const getCurrentSource = useCallback(() => codeRef.current, []);

    // ------------------------------------------------------------ autosave

    useEffect(() => {
        if (collaboration.enabled || !selectedFile || editedCode === null) {
            return;
        }

        if (editedCode === selectedFile.content) {
            return;
        }

        const timeoutId = setTimeout(async () => {
            try {
                await editorService.updateFileContent(
                    projectId,
                    selectedFile.nodeId,
                    editedCode
                );
            } catch (error) {
                console.error("Auto-save failed:", error);
            }
        }, 1000);

        return () => clearTimeout(timeoutId);
    }, [collaboration.enabled, editedCode, projectId, selectedFile, t]);

    if (loading) {
        return (
            <div className="flex h-dvh flex-col overflow-hidden bg-canvas">
                <div className="h-14 shrink-0 border-b border-line bg-surface" />
                <div className="flex flex-1 overflow-hidden">
                    <div className="w-64 shrink-0 animate-shimmer border-r border-line bg-canvas-accent" />
                    <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-surface">
                        <span
                            className="size-7 animate-spin rounded-full border-[3px] border-brand border-t-transparent"
                            aria-hidden
                        />
                        <p className="text-sm text-ink-muted">{t("Opening the project…")}</p>
                    </div>
                    <div className="hidden w-[45%] animate-shimmer bg-viewer lg:block" />
                </div>
            </div>
        );
    }


    return (
        <div className="editor-shell flex h-dvh flex-col overflow-hidden bg-canvas font-sans text-ink">
            <Header
                filename={selectedNode?.name || mainFile?.fileName || ''}
                projectName={projectName}
                isCompiling={compiler.isCompiling}
                onCompile={handleCompileLatest}
                pdfUrl={compiler.pdfUrl}
                compileStatus={compiler.status}
                collaborationStatus={collaboration.status}
                collaborationPeers={collaboration.peers}
                collaborationError={collaboration.error}
                canCompile={canCompile}
                canRenameProject={SUPPORTS_PROJECT_ACTIONS && permissions.canRenameOrDeleteProject}
                onRenameProject={handleRenameProject}
                canOpenSharing={SHARING_ENABLED}
                onOpenSharing={handleOpenSharing}
            />

            <div id="main-content" tabIndex={-1} className="relative flex flex-1 overflow-hidden outline-none">
                <Sidebar
                    width={layout.sidebarWidth}
                    hidden={layout.isSidebarHidden}
                    onHide={layout.toggleSidebar}
                    fileTree={visibleFileTree}
                    fileTreeHeight={layout.fileTreeHeight}
                    isResizingY={layout.isResizingY}
                    startResizingY={layout.startResizingY}
                    outlineData={outlineData}
                    onUploadAsset={handleUploadAsset}
                    isUploadingAsset={isUploadingAsset}
                    selectedNodeId={selectedNodeId}
                    onSelectNode={handleSelectNode}
                    onSelectOutline={handleSelectOutline}
                    mainNodeId={mainNodeId}
                    canSetMainEntry={SUPPORTS_PROJECT_ACTIONS && canEditProject}
                    canManageNodes={canEditProject && (!collaboration.enabled || collaboration.canEdit)}
                    onSetMainEntry={handleSetMainEntry}
                    onCreateNode={handleCreateNode}
                    onRenameNode={handleRenameNode}
                    onDeleteNode={handleDeleteNode}
                    onDropFiles={handleDropFilesToTree}
                />

                {layout.isSidebarHidden ? <SidebarRail onShow={layout.toggleSidebar} /> : (
                    <div
                        onMouseDown={(event) => {
                            if (event.button === 0) layout.startResizingSidebar();
                        }}
                        onDoubleClick={layout.resetSidebarWidth}
                        onKeyDown={(event) => {
                            const step = event.shiftKey ? 80 : 24;
                            if (event.key === 'ArrowLeft') layout.nudgeSidebarWidth(-step);
                            else if (event.key === 'ArrowRight') layout.nudgeSidebarWidth(step);
                            else if (event.key === 'Enter') layout.resetSidebarWidth();
                            else return;
                            event.preventDefault();
                        }}
                        role="separator"
                        aria-orientation="vertical"
                        aria-controls="editor-sidebar"
                        aria-label={t("Resize the sidebar: arrow keys adjust, Enter or double-click resets")}
                        aria-valuemin={layout.minSidebarWidth}
                        aria-valuemax={layout.maxSidebarWidth}
                        aria-valuenow={layout.sidebarWidth}
                        tabIndex={0}
                        title={t("Drag to resize · double-click to reset")}
                        className={`group hidden w-1.5 shrink-0 cursor-col-resize items-center justify-center border-x border-line outline-none transition-colors md:flex
                            ${layout.isResizingSidebar ? 'bg-brand' : 'bg-surface-muted hover:bg-brand/40 focus-visible:bg-brand'}`}
                    >
                        <span
                            className={`h-8 w-0.5 rounded-full transition-colors ${layout.isResizingSidebar ? 'bg-white/80' : 'bg-line-strong group-hover:bg-brand group-focus-visible:bg-white'}`}
                            aria-hidden
                        />
                    </div>
                )}

                {selectedNode?.type === 'asset' ? (
                    <main className="flex flex-1 items-center justify-center overflow-auto bg-canvas-accent p-6">
                        {assetPreviewUrl ? (
                            <Image
                                src={assetPreviewUrl}
                                alt={selectedNode.name}
                                unoptimized
                                width={1200}
                                height={900}
                                className="max-h-full max-w-full rounded-lg border border-line bg-surface object-contain shadow-card"
                                onError={() => {
                                    setAssetPreviewIndex((previousIndex) => {
                                        if (previousIndex + 1 < assetPreviewCandidates.length) {
                                            return previousIndex + 1;
                                        }

                                        return previousIndex;
                                    });
                                }}
                            />
                        ) : (
                            <p className="text-sm text-ink-subtle">{t("This file cannot be previewed.")}</p>
                        )}
                    </main>
                ) : selectedNode?.type === 'file' ? (
                    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                        <CodeEditor
                            key={selectedNode.id}
                            handleRef={editorHandleRef}
                            code={code}
                            onChange={setEditedCode}
                            onUploadAsset={handleUploadAsset}
                            onDropImages={handleDropImagesToEditor}
                            onDropProblem={showDropProblem}
                            isUploadingAsset={isUploadingAsset}
                            gotoLine={isTextShown && gotoLine?.nodeId === selectedNodeId ? gotoLine : null}
                            onSelectionChange={setSelectedText}
                            diagnostics={fileDiagnostics}
                            nodeId={selectedNode.id}
                            isTextShown={isTextShown}
                            collaboration={collaboration.binding}
                            readOnly={!canEditProject || (collaboration.enabled && !collaboration.canEdit)}
                        />

                        {showCompileLog && (
                            <CompileLogPanel
                                entries={compiler.logEntries}
                                rawLog={compiler.rawLog}
                                canOpenEntry={canOpenLogEntry}
                                onOpenEntry={handleOpenLogEntry}
                                fixes={logFixes}
                                onApplyFix={handleApplyFix}
                                onClose={compiler.clearLog}
                            />
                        )}
                    </div>
                ) : (
                    <main className="flex flex-1 flex-col items-center justify-center gap-2 bg-surface p-6 text-center">
                        <FileText className="size-10 text-ink-subtle/40" strokeWidth={1.5} aria-hidden />
                        <p className="text-sm font-medium text-ink">{t("No file is open")}</p>
                        <p className="max-w-xs text-[13px] text-ink-muted">{t("Choose a file in the sidebar to start editing.")}</p>
                    </main>
                )}

                <div
                    onMouseDown={layout.startResizingX}
                    onDoubleClick={layout.resetPreviewWidth}
                    onKeyDown={(event) => {
                        if (event.key === 'ArrowLeft') {
                            event.preventDefault();
                            layout.nudgePreviewWidth(event.shiftKey ? 80 : 24);
                        }
                        if (event.key === 'ArrowRight') {
                            event.preventDefault();
                            layout.nudgePreviewWidth(event.shiftKey ? -80 : -24);
                        }
                        if (event.key === 'Enter') {
                            event.preventDefault();
                            layout.resetPreviewWidth();
                        }
                    }}
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={t("Resize the preview: arrow keys adjust, Enter or double-click resets")}
                    tabIndex={0}
                    title={t("Drag to resize · double-click to reset")}
                    className={`group z-[var(--z-resizer)] hidden w-1.5 shrink-0 cursor-col-resize items-center justify-center border-x border-line transition-colors focus-visible:outline-none lg:flex
                        ${layout.isResizingX ? 'bg-brand' : 'bg-surface-muted hover:bg-brand/40 focus-visible:bg-brand'}`}
                >
                    <span
                        className={`h-8 w-0.5 rounded-full transition-colors ${layout.isResizingX ? 'bg-white/80' : 'bg-line-strong group-hover:bg-brand group-focus-visible:bg-white'}`}
                        aria-hidden
                    />
                </div>

                <PreviewPane
                    width={layout.previewWidth}
                    activeTab={previewTab}
                    onTabChange={setPreviewTab}
                    showAssistantTab={RESEARCH_ASSISTANT_ENABLED}
                    showReviewTab={CONFERENCE_REVIEW_ENABLED}
                    projectId={projectId}
                    projectName={projectName}
                    filename={selectedNode?.name || mainFile?.fileName || ''}
                    getSource={getCurrentSource}
                    pdfUrl={compiler.pdfUrl}
                    isCompiling={compiler.isCompiling}
                    isResizing={layout.isResizingX || layout.isResizingSidebar}
                    hasCompileError={compiler.status === 'error'}
                    aiResult={ai.result}
                    isScanning={ai.isScanning}
                    aiError={ai.error}
                    scannedSelection={ai.scannedSelection}
                    hasSelection={selectedText.trim().length > 0 && code.includes(selectedText)}
                    hasDocument={selectedNode?.type === 'file' && selectedFile?.nodeId === selectedNodeId}
                    canScanAi={canEditProject}
                    isAiStale={ai.isStale}
                    canScanWholeDocument={Boolean(mainNodeId) && !compiler.isCompiling}
                    isPreparingDocument={ai.phase === 'preparing'}
                    scannedDocument={ai.scannedDocument}
                    onScanWholeDocument={handleScanWholeDocument}
                    onScanDocument={handleScanDocument}
                    onScanSelection={handleScanSelection}
                    onScanFile={handleScanFile}
                    onScanText={handleScanText}
                    onCancelAi={ai.reset}
                    onJumpToLine={handleJumpToLine}
                    onApplyReplacement={handleApplyReplacement}
                />
            </div>
            <ShareProjectDialog
                open={isShareOpen}
                projectId={projectId}
                projectTitle={projectName}
                onClose={handleCloseSharing}
            />
            <EditorNotice notice={notice} onDismiss={dismissNotice} />
        </div>
    );
}
