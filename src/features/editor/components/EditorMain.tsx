'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Image from 'next/image';
import { FileText } from 'lucide-react';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
    CONFERENCE_REVIEW_ENABLED,
    RESEARCH_ASSISTANT_ENABLED,
    SHARING_ENABLED,
    SUPPORTS_PROJECT_ACTIONS,
} from '@/lib/capabilities';
import { projectPermissions } from '@/lib/permissions';
import { projectService } from '@/features/projects/services/project.service';
import { ShareProjectDialog } from '@/features/sharing';
import { useCollaboration } from '@/features/collaboration';
import { useAiDetector } from '@/features/ai/hooks/useAiDetector';
import { useEditorLayout } from '../hooks/useEditor';
import { useCompiler } from '../hooks/useCompiler';
import { useOutline } from '../hooks/useOutline';
import { useProject } from '../hooks/useProject';
import { useProjectSourceSnapshot } from '../hooks/useProjectSourceSnapshot';
import { editorService } from '../services/editor.service';
import { saveBeforeCompile } from '../utils/saveBeforeCompile';
import { FileContentResponse, ProjectNode } from '../types/editor.type';

import Header from './Header';
import Sidebar from './Sidebar';
import CodeEditor from './CodeEditor';
import CompileLogPanel from './CompileLogPanel';
import PreviewPane, { PreviewTab } from './PreviewPane';

interface EditorMainProps {
    projectId: string;
}

class PdfCompilationError extends Error {
    constructor() {
        super('Không thể dựng PDF để quét. Hãy xem lỗi biên dịch và thử lại.');
    }
}

const ensureGraphicxPackage = (latexContent: string) => {
    if (/\\usepackage(?:\[[^\]]*\])?\{graphicx\}/.test(latexContent)) {
        return latexContent;
    }

    if (/\\documentclass(?:\[[^\]]*\])?\{[^}]+\}/.test(latexContent)) {
        return latexContent.replace(
            /(\\documentclass(?:\[[^\]]*\])?\{[^}]+\})/,
            '$1\n\\usepackage{graphicx}'
        );
    }

    return `\\usepackage{graphicx}\n${latexContent}`;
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
    const { projectName, fileTree, mainFile, mainNodeId, currentUserRole, loading, refreshProject } =
        useProject(projectId);
    const { confirm, confirmDialog } = useConfirmDialog();

    const [editedCode, setEditedCode] = useState<string | null>(null);
    const [isUploadingAsset, setIsUploadingAsset] = useState(false);
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
    const [selectedFile, setSelectedFile] = useState<FileContentResponse | null>(null);
    const [assetPreviewCandidates, setAssetPreviewCandidates] = useState<string[]>([]);
    const [assetPreviewIndex, setAssetPreviewIndex] = useState(0);
    const [uploadedAssetPreviewMap, setUploadedAssetPreviewMap] = useState<Record<string, string>>({});
    const [gotoLine, setGotoLine] = useState<{ line: number; nonce: number } | null>(null);
    const [previewTab, setPreviewTab] = useState<PreviewTab>('pdf');
    const [selectedText, setSelectedText] = useState('');
    const [isShareOpen, setIsShareOpen] = useState(false);
    const [aiScope, setAiScope] = useState<'file' | 'project'>('file');
    const uploadedAssetPreviewMapRef = useRef<Record<string, string>>({});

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
    const projectSnapshot = useProjectSourceSnapshot(projectId, fileTree, mainNodeId, loadedNodeId, code);
    const documentAi = useAiDetector(projectId, null, projectSnapshot);
    const ai = aiScope === 'project' ? documentAi : fileAi;
    const outlineData = useOutline(selectedNode?.type === 'file' ? code : '');
    const assetPreviewUrl = assetPreviewCandidates[assetPreviewIndex] || null;
    const permissions = projectPermissions(currentUserRole);
    const canEditProject = permissions.canEdit;
    const handleOpenSharing = useCallback(() => setIsShareOpen(true), []);
    const handleCloseSharing = useCallback(() => setIsShareOpen(false), []);

    /**
     * Latest-value refs. Handlers read these instead of closing over state that
     * changes on every keystroke, which is what lets them stay referentially
     * stable — and that in turn lets the memoised panels skip re-rendering
     * while the user types.
     */
    const codeRef = useRef(code);
    const fileTreeRef = useRef(fileTree);
    const mainFileRef = useRef(mainFile);
    const mainNodeIdRef = useRef(mainNodeId);
    const selectedFileRef = useRef(selectedFile);
    const selectedNodeIdRef = useRef(selectedNodeId);
    const selectedTextRef = useRef(selectedText);
    const compileRef = useRef(compiler.compilePdf);
    const collaborationRef = useRef(collaboration);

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
        if (!selectedNodeId && mainNodeId) {
            setSelectedNodeId(mainNodeId);
        }
    }, [selectedNodeId, mainNodeId]);

    useEffect(() => {
        if (!selectedNode) {
            return;
        }

        let isActive = true;

        const loadSelectedContent = async () => {
            if (selectedNode.type === 'file') {
                try {
                    const file = await editorService.getFileContent(projectId, selectedNode.id);
                    if (!isActive) {
                        return;
                    }

                    setSelectedFile(file);
                    setEditedCode(null);
                    setAssetPreviewCandidates([]);
                    setAssetPreviewIndex(0);
                } catch (error) {
                    console.error('Failed to load selected file:', error);
                }

                return;
            }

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
                        console.error('Asset preview fetch failed, fallback to direct URLs:', error);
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
    }, [projectId, selectedNode, uploadedAssetPreviewMap, getAssetPreviewCandidates]);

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
        if (!canEditProject) throw new Error('Bạn cần quyền owner hoặc editor để quét tài liệu.');
        if (!mainNodeIdRef.current) throw new Error('Hãy chọn tệp LaTeX chính trước khi quét toàn bộ tài liệu.');
        const currentFile = selectedFileRef.current;
        const currentCode = codeRef.current;
        const currentCollaboration = collaborationRef.current;
        const node = fileTreeRef.current.find((entry) => entry.id === selectedNodeIdRef.current);
        if (node?.type === 'file' && currentFile?.nodeId !== node.id) {
            throw new Error('Đang mở nội dung tệp. Hãy đợi tải xong rồi thử lại.');
        }
        if (currentCollaboration.enabled && !currentCollaboration.canEdit) {
            throw new Error('Chưa đồng bộ được nội dung realtime. Hãy đợi kết nối lại.');
        }
        await saveBeforeCompile(projectId, node?.type === 'file' ? currentFile : null, currentCode,
            currentCollaboration.enabled ? currentCollaboration.flush : undefined, signal);
        signal?.throwIfAborted();
        const url = await compileRef.current();
        signal?.throwIfAborted();
        if (!url) throw new PdfCompilationError();
        return url;
    }, [canEditProject, projectId]);

    const reportCompileError = compiler.reportError;
    const handleCompileLatest = useCallback(async () => {
        setPreviewTab('pdf');
        try {
            await prepareLatestPdf();
        } catch (error) {
            // compilePdf has already recorded the real TeX log on failure.
            if (!(error instanceof PdfCompilationError)) {
                reportCompileError(error instanceof Error ? error.message : 'Không thể lưu nội dung trước khi biên dịch.');
            }
        }
    }, [prepareLatestPdf, reportCompileError]);

    const handleUploadAsset = useCallback(async (file: File) => {
        if (!projectId || !canEditProject) {
            return;
        }

        const currentCollaboration = collaborationRef.current;
        if (currentCollaboration.enabled && !currentCollaboration.canEdit) {
            return;
        }

        const imagesFolderNode = fileTreeRef.current.find(
            (node) => node.type === 'folder' && node.name.toLowerCase() === 'images'
        );

        setIsUploadingAsset(true);
        try {
            const uploaded = await editorService.uploadAsset(projectId, file, imagesFolderNode?.id);
            const targetNodeId = selectedFileRef.current?.nodeId ?? mainNodeIdRef.current;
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
            console.error('Asset upload failed:', error);
        } finally {
            setIsUploadingAsset(false);
        }
    }, [canEditProject, projectId, refreshProject]);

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
            console.error('Create node failed:', error);
        }
    }, [canEditProject, projectId, refreshProject]);

    const handleRenameNode = useCallback(async (nodeId: string, newName: string) => {
        if (!canEditProject) return;
        try {
            await editorService.renameNode(projectId, nodeId, newName);
            await refreshProject();
        } catch (error) {
            console.error('Rename node failed:', error);
        }
    }, [canEditProject, projectId, refreshProject]);

    const handleDeleteNode = useCallback(async (node: ProjectNode) => {
        if (!canEditProject) return;
        const label = node.type === 'folder' ? 'thư mục' : 'tệp';
        const confirmed = await confirm({
            title: `Xoá ${label}?`,
            subject: node.name,
            description: node.type === 'folder'
                ? 'Toàn bộ nội dung bên trong cũng sẽ bị xoá. Thao tác này không hoàn tác được.'
                : 'Thao tác này không hoàn tác được.',
            confirmLabel: `Xoá ${label}`,
        });
        if (!confirmed) {
            return;
        }

        try {
            await editorService.deleteNode(projectId, node.id);

            if (node.id === selectedNodeIdRef.current) {
                setSelectedNodeId(null);
                setSelectedFile(null);
                setEditedCode(null);
            }

            await refreshProject();
        } catch (error) {
            console.error('Delete node failed:', error);
        }
    }, [canEditProject, confirm, projectId, refreshProject]);

    const handleSetMainEntry = useCallback(async (node: ProjectNode) => {
        if (!canEditProject) return;
        try {
            await projectService.setMainEntry(projectId, node.id);
            await refreshProject();
        } catch (error) {
            console.error('Set main entry failed:', error);
        }
    }, [canEditProject, projectId, refreshProject]);

    const handleRenameProject = useCallback(async (title: string) => {
        await projectService.rename(projectId, title);
        await refreshProject();
    }, [projectId, refreshProject]);

    const handleSelectNode = useCallback((node: ProjectNode) => {
        setSelectedNodeId(node.id);
    }, []);

    const handleJumpToLine = useCallback((line: number) => {
        setGotoLine({ line, nonce: Date.now() });
    }, []);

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
        return scanCompiledDocument(prepareLatestPdf, `${projectName || 'document'}.pdf`);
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
                console.error('Auto-save failed:', error);
            }
        }, 1000);

        return () => clearTimeout(timeoutId);
    }, [collaboration.enabled, editedCode, projectId, selectedFile]);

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
                        <p className="text-sm text-ink-muted">Đang mở dự án…</p>
                    </div>
                    <div className="hidden w-[45%] animate-shimmer bg-viewer lg:block" />
                </div>
            </div>
        );
    }

    const showCompileLog = compiler.status === 'error' && Boolean(compiler.rawLog);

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
                canCompile={
                    canEditProject && !ai.isScanning && (
                        !collaboration.enabled ||
                        collaboration.status === 'synced' ||
                        collaboration.status === 'syncing'
                    )
                }
                canRenameProject={SUPPORTS_PROJECT_ACTIONS && permissions.canRenameOrDeleteProject}
                onRenameProject={handleRenameProject}
                canOpenSharing={SHARING_ENABLED}
                onOpenSharing={handleOpenSharing}
            />

            <div id="main-content" tabIndex={-1} className="relative flex flex-1 overflow-hidden outline-none">
                <Sidebar
                    fileTree={fileTree}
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
                />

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
                            <p className="text-sm text-ink-subtle">
                                Không xem trước được tệp này.
                            </p>
                        )}
                    </main>
                ) : selectedNode?.type === 'file' ? (
                    <div className="flex min-w-0 flex-1 flex-col">
                        <CodeEditor
                            key={selectedNode.id}
                            code={code}
                            onChange={setEditedCode}
                            onUploadAsset={handleUploadAsset}
                            isUploadingAsset={isUploadingAsset}
                            gotoLine={gotoLine}
                            onSelectionChange={setSelectedText}
                            diagnostics={compiler.logEntries}
                            collaboration={collaboration.binding}
                            readOnly={!canEditProject || (collaboration.enabled && !collaboration.canEdit)}
                        />

                        {showCompileLog && (
                            <CompileLogPanel
                                entries={compiler.logEntries}
                                rawLog={compiler.rawLog}
                                onJumpToLine={handleJumpToLine}
                                onClose={compiler.clearLog}
                            />
                        )}
                    </div>
                ) : (
                    <main className="flex flex-1 flex-col items-center justify-center gap-2 bg-surface p-6 text-center">
                        <FileText className="size-10 text-ink-subtle/40" strokeWidth={1.5} aria-hidden />
                        <p className="text-sm font-medium text-ink">Chưa mở tệp nào</p>
                        <p className="max-w-xs text-[13px] text-ink-muted">
                            Chọn một tệp ở thanh bên để bắt đầu soạn thảo.
                        </p>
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
                    aria-label="Đổi chiều rộng khung xem trước — mũi tên để chỉnh, Enter hoặc nháy đúp để đặt lại"
                    tabIndex={0}
                    title="Kéo để chỉnh · nháy đúp để đặt lại"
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
                    isResizing={layout.isResizingX}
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
            {confirmDialog}
        </div>
    );
}
