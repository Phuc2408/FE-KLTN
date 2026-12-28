'use client';

import React, { memo, useEffect, useMemo, useState } from 'react';
import {
    ChevronRight,
    FilePlus,
    FolderPlus,
    ListTree,
    Loader2,
    PanelLeftClose,
    PanelLeftOpen,
    Search,
    Upload,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { OutlineItem, ProjectNode } from '../types/editor.type';
import { ASSET_ACCEPT, hasDraggedFiles } from '../utils/assetFiles';
import { buildFileTree, getAncestorIds } from '../utils/buildFileTree';
import FileTree from './FileTree';
import { useT } from '@/lib/i18n';

/** Drop target meaning the project's top level rather than a folder. */
const ROOT_DROP = '';

const HIDE_BUTTON_ID = 'editor-sidebar-hide';
const SHOW_BUTTON_ID = 'editor-sidebar-show';

/** Hiding and showing swap one button for the other, so keyboard focus moves along. */
const focusSoon = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());

interface SidebarProps {
    width: number;
    /** Kept mounted while hidden, so open folders and the search survive. */
    hidden: boolean;
    onHide: () => void;
    fileTree: ProjectNode[];
    fileTreeHeight: number;
    startResizingY: () => void;
    isResizingY: boolean;
    outlineData: OutlineItem[];
    onUploadAsset: (file: File) => Promise<void>;
    isUploadingAsset: boolean;
    selectedNodeId: string | null;
    onSelectNode: (node: ProjectNode) => void;
    onSelectOutline?: (item: OutlineItem) => void;
    mainNodeId: string | null;
    canSetMainEntry: boolean;
    canManageNodes: boolean;
    onSetMainEntry: (node: ProjectNode) => void;
    onCreateNode: (name: string, type: 'file' | 'folder', parentId?: string) => Promise<void>;
    onRenameNode: (nodeId: string, newName: string) => Promise<void>;
    onDeleteNode: (node: ProjectNode) => Promise<void>;
    /** Files dragged in from the computer; `parentId` is absent for the top level. */
    onDropFiles: (files: File[], parentId?: string) => void;
}

/**
 * Memoised: EditorMain re-renders on every keystroke, but none of this
 * sidebar's props change while the user is only editing body text, so it can
 * skip the whole file tree + outline reconciliation.
 */
function Sidebar({
    width,
    hidden,
    onHide,
    fileTree,
    fileTreeHeight,
    startResizingY,
    isResizingY,
    outlineData,
    onUploadAsset,
    isUploadingAsset,
    selectedNodeId,
    onSelectNode,
    onSelectOutline,
    mainNodeId,
    canSetMainEntry,
    canManageNodes,
    onSetMainEntry,
    onCreateNode,
    onRenameNode,
    onDeleteNode,
    onDropFiles,
}: SidebarProps) {
    const { t, rich } = useT();
    const fileInputRef = React.useRef<HTMLInputElement | null>(null);
    const [query, setQuery] = useState('');
    const [renamingId, setRenamingId] = useState<string | null>(null);
    const [draft, setDraft] = useState<{ type: 'file' | 'folder' } | null>(null);
    /** Folder id the dragged files would land in, ROOT_DROP for the top level, null when not dragging. */
    const [dropTarget, setDropTarget] = useState<string | null>(null);

    // Folders the user explicitly opened / closed. Expansion is derived from
    // these plus the path to the selected file, so no effect is needed.
    const [opened, setOpened] = useState<Set<string>>(new Set());
    const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

    const ancestorsOfSelected = useMemo(
        () => (selectedNodeId ? getAncestorIds(fileTree, selectedNodeId) : []),
        [fileTree, selectedNodeId]
    );

    const expanded = useMemo(() => {
        const next = new Set(opened);
        // Reveal the selected file unless the user deliberately closed a parent.
        ancestorsOfSelected.forEach((id) => {
            if (!collapsed.has(id)) {
                next.add(id);
            }
        });
        return next;
    }, [opened, collapsed, ancestorsOfSelected]);

    const term = query.trim().toLowerCase();

    const { tree, forcedExpand } = useMemo(() => {
        if (!term) {
            return { tree: buildFileTree(fileTree), forcedExpand: null as Set<string> | null };
        }

        // Keep matches plus every ancestor, then expand the whole path.
        const keep = new Set<string>();
        fileTree
            .filter((node) => node.name.toLowerCase().includes(term))
            .forEach((node) => {
                keep.add(node.id);
                getAncestorIds(fileTree, node.id).forEach((id) => keep.add(id));
            });

        return {
            tree: buildFileTree(fileTree.filter((node) => keep.has(node.id) || node.type === 'project')),
            forcedExpand: keep,
        };
    }, [fileTree, term]);

    const effectiveExpanded = forcedExpand ?? expanded;

    const toggleExpand = (id: string) => {
        const isOpen = expanded.has(id);

        setOpened((current) => {
            const next = new Set(current);
            if (isOpen) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });

        setCollapsed((current) => {
            const next = new Set(current);
            if (isOpen) {
                next.add(id);
            } else {
                next.delete(id);
            }
            return next;
        });
    };

    /** The folder under the pointer: a folder row, a file's parent folder, else the top level. */
    const folderAt = (target: EventTarget | null) => {
        const id = (target as Element | null)?.closest?.('[data-drop-target]')?.getAttribute('data-drop-target');
        return fileTree.some((node) => node.id === id && node.type === 'folder') ? (id as string) : ROOT_DROP;
    };

    const handleDragOver = (event: React.DragEvent) => {
        if (!canManageNodes || !hasDraggedFiles(event.dataTransfer)) {
            return;
        }
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        const next = folderAt(event.target);
        setDropTarget((current) => (current === next ? current : next));
    };

    const handleDragLeave = (event: React.DragEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setDropTarget(null);
        }
    };

    const handleDrop = (event: React.DragEvent) => {
        if (!canManageNodes || !hasDraggedFiles(event.dataTransfer)) {
            return;
        }
        event.preventDefault();
        setDropTarget(null);

        const files = Array.from(event.dataTransfer.files);
        const folderId = folderAt(event.target);
        if (folderId !== ROOT_DROP) {
            // Show where the files went.
            setOpened((current) => new Set(current).add(folderId));
            setCollapsed((current) => {
                const next = new Set(current);
                next.delete(folderId);
                return next;
            });
        }
        if (files.length > 0) {
            onDropFiles(files, folderId || undefined);
        }
    };

    const dropFolderName = dropTarget ? fileTree.find((node) => node.id === dropTarget)?.name : null;

    const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = event.target.files?.[0];
        if (!selectedFile) {
            return;
        }

        await onUploadAsset(selectedFile);
        event.target.value = '';
    };

    /** New nodes are created inside the selected folder, else at the root. */
    const draftParentId = useMemo(() => {
        const selected = fileTree.find((node) => node.id === selectedNodeId);
        if (!selected) {
            return undefined;
        }
        if (selected.type === 'folder') {
            return selected.id;
        }
        return selected.parentId || undefined;
    }, [fileTree, selectedNodeId]);

    const submitDraft = async (name: string) => {
        const trimmed = name.trim();
        setDraft(null);

        if (!trimmed || !draft) {
            return;
        }

        await onCreateNode(trimmed, draft.type, draftParentId);
    };

    return (
        <aside
            id="editor-sidebar"
            style={{ width }}
            className={cn('hidden h-full shrink-0 flex-col bg-canvas-accent', !hidden && 'md:flex')}
        >
            {/* FILE TREE — also the drop zone for files dragged from the computer */}
            <div
                style={{ height: fileTreeHeight }}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={cn(
                    'relative flex min-h-[120px] flex-col',
                    dropTarget === ROOT_DROP && 'bg-brand-soft/40 outline-2 -outline-offset-2 outline-dashed outline-brand'
                )}
            >
                <div className="shrink-0 border-b border-line px-3 py-2.5">
                    <div className="mb-2 flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-subtle">{t("Files")}</span>

                        <div className="flex items-center gap-0.5">
                            <IconButton
                                label={t("New file")}
                                disabled={!canManageNodes}
                                onClick={() => setDraft({ type: 'file' })}
                            >
                                <FilePlus className="size-3.5" aria-hidden />
                            </IconButton>
                            <IconButton
                                label={t("New folder")}
                                disabled={!canManageNodes}
                                onClick={() => setDraft({ type: 'folder' })}
                            >
                                <FolderPlus className="size-3.5" aria-hidden />
                            </IconButton>
                            <IconButton
                                label={t("Upload images")}
                                disabled={isUploadingAsset || !canManageNodes}
                                onClick={() => fileInputRef.current?.click()}
                            >
                                {isUploadingAsset ? (
                                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                                ) : (
                                    <Upload className="size-3.5" aria-hidden />
                                )}
                            </IconButton>
                            <input
                                ref={fileInputRef}
                                type="file"
                                className="hidden"
                                accept={ASSET_ACCEPT}
                                onChange={handleFileSelected}
                            />
                            <span className="mx-0.5 h-4 w-px bg-line" aria-hidden />
                            <IconButton
                                id={HIDE_BUTTON_ID}
                                label={t("Hide files and outline")}
                                onClick={() => {
                                    onHide();
                                    focusSoon(SHOW_BUTTON_ID);
                                }}
                            >
                                <PanelLeftClose className="size-3.5" aria-hidden />
                            </IconButton>
                        </div>
                    </div>

                    <div className="relative">
                        <Search
                            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-subtle"
                            aria-hidden
                        />
                        <input
                            type="text"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder={t("Search files…")}
                            aria-label={t("Search files")}
                            className="h-8 w-full rounded-md border border-line bg-surface pl-8 pr-2 text-xs text-ink transition-colors placeholder:text-ink-subtle focus:border-brand focus:outline-none focus:ring-2 focus:ring-[var(--brand-ring)]"
                        />
                    </div>
                </div>

                <div className="scrollbar-slim flex-1 overflow-y-auto py-1.5">
                    {draft && (
                        <DraftRow
                            type={draft.type}
                            onSubmit={submitDraft}
                            onCancel={() => setDraft(null)}
                        />
                    )}

                    {tree.length === 0 ? (
                        <p className="px-4 py-3 text-xs text-ink-subtle">
                            {term ? t("No files match.") : t("No files yet.")}
                        </p>
                    ) : (
                        <FileTree
                            nodes={tree}
                            selectedNodeId={selectedNodeId}
                            mainNodeId={mainNodeId}
                            expanded={effectiveExpanded}
                            renamingId={renamingId}
                            canSetMainEntry={canSetMainEntry}
                            canManageNodes={canManageNodes}
                            dropTargetId={dropTarget}
                            onToggleExpand={toggleExpand}
                            onSelect={onSelectNode}
                            onStartRename={setRenamingId}
                            onSubmitRename={async (id, name) => {
                                setRenamingId(null);
                                await onRenameNode(id, name);
                            }}
                            onCancelRename={() => setRenamingId(null)}
                            onDelete={onDeleteNode}
                            onSetMainEntry={onSetMainEntry}
                        />
                    )}
                </div>

                {dropTarget !== null && (
                    <p className="pointer-events-none shrink-0 border-t border-brand-line bg-brand-soft px-3 py-2 text-center text-xs font-medium text-brand-soft-ink">
                        {dropFolderName ? t("Drop to upload to the “{dropFolderName}” folder", { dropFolderName }) : t("Drop to upload to the root folder")}
                    </p>
                )}
            </div>

            {/* VERTICAL RESIZER */}
            <div
                onMouseDown={startResizingY}
                role="separator"
                aria-orientation="horizontal"
                aria-label={t("Resize the file list")}
                className={cn(
                    'group flex h-1.5 shrink-0 cursor-row-resize items-center justify-center border-y border-line transition-colors',
                    isResizingY ? 'bg-brand' : 'bg-surface-muted hover:bg-brand/40'
                )}
            >
                <span
                    className={cn(
                        'h-0.5 w-8 rounded-full transition-colors',
                        isResizingY ? 'bg-white/80' : 'bg-line-strong group-hover:bg-brand'
                    )}
                    aria-hidden
                />
            </div>

            {/* OUTLINE */}
            <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2.5">
                    <ListTree className="size-3.5 text-ink-subtle" aria-hidden />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-subtle">{t("Outline")}</span>
                </div>

                <div className="scrollbar-slim flex-1 overflow-y-auto py-1.5">
                    {outlineData.length === 0 ? (
                        <p className="px-4 py-3 text-center text-xs leading-relaxed text-ink-subtle">{rich("No sections yet. Add a <code>\\section{}</code> to build the outline.", { code: (chunk) => <code className="font-mono">{chunk}</code> })}</p>
                    ) : (
                        outlineData.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => onSelectOutline?.(item)}
                                title={t("Line {lineNumber}", { lineNumber: item.lineNumber })}
                                className={cn(
                                    'group flex w-full cursor-pointer items-center gap-2 py-1.5 pr-3 text-left text-[13px] transition-colors hover:bg-brand-soft hover:text-brand-soft-ink',
                                    item.type === 'section' && 'pl-3 font-medium text-ink',
                                    item.type === 'subsection' && 'pl-7 text-ink-muted',
                                    item.type === 'subsubsection' && 'pl-11 text-ink-subtle'
                                )}
                            >
                                {item.type === 'section' ? (
                                    <ChevronRight
                                        className="size-3 shrink-0 text-ink-subtle group-hover:text-brand"
                                        aria-hidden
                                    />
                                ) : (
                                    <span
                                        className="size-1 shrink-0 rounded-full bg-ink-subtle group-hover:bg-brand"
                                        aria-hidden
                                    />
                                )}
                                <span className="truncate">{item.title}</span>
                            </button>
                        ))
                    )}
                </div>
            </div>
        </aside>
    );
}

export default memo(Sidebar);

/** Takes the sidebar's place while it is hidden, with the button that brings it back. */
export function SidebarRail({ onShow }: { onShow: () => void }) {
    const { t } = useT();
    return (
        <div className="hidden w-9 shrink-0 justify-center border-r border-line bg-canvas-accent pt-2.5 md:flex">
            <IconButton
                id={SHOW_BUTTON_ID}
                label={t("Show files and outline")}
                onClick={() => {
                    onShow();
                    focusSoon(HIDE_BUTTON_ID);
                }}
            >
                <PanelLeftOpen className="size-4" aria-hidden />
            </IconButton>
        </div>
    );
}

function IconButton({
    id,
    label,
    onClick,
    disabled = false,
    children,
}: {
    id?: string;
    label: string;
    onClick: () => void;
    disabled?: boolean;
    children: React.ReactNode;
}) {
    return (
        <button
            id={id}
            type="button"
            onClick={onClick}
            disabled={disabled}
            title={label}
            aria-label={label}
            className="grid size-6 cursor-pointer place-items-center rounded-md text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink disabled:opacity-40"
        >
            {children}
        </button>
    );
}

function DraftRow({
    type,
    onSubmit,
    onCancel,
}: {
    type: 'file' | 'folder';
    onSubmit: (name: string) => void;
    onCancel: () => void;
}) {
    const [value, setValue] = useState(type === 'file' ? '.tex' : '');
    const inputRef = React.useRef<HTMLInputElement>(null);

    useEffect(() => {
        inputRef.current?.focus();
        inputRef.current?.setSelectionRange(0, 0);
    }, []);

    return (
        <div className="flex items-center gap-1.5 border-l-2 border-brand bg-brand-soft/40 py-1.5 pl-2 pr-2">
            {type === 'folder' ? (
                <FolderPlus className="size-4 shrink-0 text-warn" aria-hidden />
            ) : (
                <FilePlus className="size-4 shrink-0 text-ink-subtle" aria-hidden />
            )}
            <input
                ref={inputRef}
                value={value}
                onChange={(event) => setValue(event.target.value)}
                onBlur={() => onSubmit(value)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        onSubmit(value);
                    }
                    if (event.key === 'Escape') {
                        event.preventDefault();
                        onCancel();
                    }
                }}
                placeholder={type === 'file' ? 'ten-file.tex' : 'ten-thu-muc'}
                className="min-w-0 flex-1 rounded border border-brand bg-surface px-1 py-0.5 text-[13px] text-ink outline-none"
            />
        </div>
    );
}
