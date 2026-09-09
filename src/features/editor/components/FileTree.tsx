'use client';

import { useEffect, useRef, useState } from 'react';
import {
    ChevronRight,
    FileText,
    Folder,
    FolderOpen,
    ImageIcon,
    MoreHorizontal,
    Pencil,
    Star,
    Trash2,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { ProjectNode } from '../types/editor.type';
import { TreeNode } from '../utils/buildFileTree';

interface FileTreeProps {
    nodes: TreeNode[];
    depth?: number;
    selectedNodeId: string | null;
    mainNodeId: string | null;
    expanded: Set<string>;
    renamingId: string | null;
    canSetMainEntry: boolean;
    canManageNodes: boolean;
    onToggleExpand: (id: string) => void;
    onSelect: (node: ProjectNode) => void;
    onStartRename: (id: string) => void;
    onSubmitRename: (id: string, name: string) => void;
    onCancelRename: () => void;
    onDelete: (node: ProjectNode) => void;
    onSetMainEntry: (node: ProjectNode) => void;
}

export default function FileTree(props: FileTreeProps) {
    const { nodes, depth = 0 } = props;

    return (
        <ul role={depth === 0 ? 'tree' : 'group'} className="min-w-0">
            {nodes.map((node) => (
                <TreeRow key={node.id} node={node} depth={depth} {...props} />
            ))}
        </ul>
    );
}

function TreeRow({ node, depth, ...props }: FileTreeProps & { node: TreeNode; depth: number }) {
    const {
        selectedNodeId,
        mainNodeId,
        expanded,
        renamingId,
        canSetMainEntry,
        canManageNodes,
        onToggleExpand,
        onSelect,
        onStartRename,
        onSubmitRename,
        onCancelRename,
        onDelete,
        onSetMainEntry,
    } = props;

    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    const isFolder = node.type === 'folder';
    const isOpen = expanded.has(node.id);
    const isActive = selectedNodeId === node.id;
    const isMain = mainNodeId === node.id;
    const isRenaming = renamingId === node.id;
    const isTex = node.type === 'file' && node.name.toLowerCase().endsWith('.tex');

    useEffect(() => {
        if (!menuOpen) {
            return;
        }

        const handlePointerDown = (event: MouseEvent) => {
            if (!menuRef.current?.contains(event.target as Node)) {
                setMenuOpen(false);
            }
        };

        document.addEventListener('mousedown', handlePointerDown);
        return () => document.removeEventListener('mousedown', handlePointerDown);
    }, [menuOpen]);

    const indent = 8 + depth * 14;

    return (
        <li>
            <div
                className={cn(
                    'group relative flex items-center gap-1.5 border-l-2 pr-1 transition-colors',
                    isActive
                        ? 'border-brand bg-brand-soft text-brand-soft-ink'
                        : 'border-transparent text-ink-muted hover:bg-surface-muted hover:text-ink'
                )}
            >
                <button
                    type="button"
                    onClick={() => (isFolder ? onToggleExpand(node.id) : onSelect(node))}
                    style={{ paddingLeft: indent }}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 py-1.5 text-left text-[13px]"
                >
                    {isFolder ? (
                        <ChevronRight
                            className={cn(
                                'size-3 shrink-0 text-ink-subtle transition-transform',
                                isOpen && 'rotate-90'
                            )}
                            aria-hidden
                        />
                    ) : (
                        <span className="w-3 shrink-0" aria-hidden />
                    )}

                    {isFolder ? (
                        isOpen ? (
                            <FolderOpen className="size-4 shrink-0 text-warn" aria-hidden />
                        ) : (
                            <Folder className="size-4 shrink-0 text-warn" aria-hidden />
                        )
                    ) : node.type === 'asset' ? (
                        <ImageIcon className="size-4 shrink-0 text-accent" aria-hidden />
                    ) : (
                        <FileText className="size-4 shrink-0 text-ink-subtle" aria-hidden />
                    )}

                    {isRenaming ? (
                        <RenameInput
                            initialValue={node.name}
                            onSubmit={(value) => onSubmitRename(node.id, value)}
                            onCancel={onCancelRename}
                        />
                    ) : (
                        <span className={cn('truncate', isActive && 'font-medium')}>{node.name}</span>
                    )}

                    {isMain && !isRenaming && (
                        <span
                            title="File chính khi biên dịch"
                            className="ml-auto shrink-0 rounded bg-brand-soft px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-brand-soft-ink"
                        >
                            main
                        </span>
                    )}
                </button>

                {!isRenaming && canManageNodes && (
                    <div className="relative shrink-0" ref={menuRef}>
                        <button
                            type="button"
                            onClick={() => setMenuOpen((open) => !open)}
                            aria-label={`Tuỳ chọn cho ${node.name}`}
                            aria-expanded={menuOpen}
                            className={cn(
                                'grid size-6 cursor-pointer place-items-center rounded text-ink-subtle transition-all hover:bg-surface hover:text-ink',
                                menuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
                            )}
                        >
                            <MoreHorizontal className="size-3.5" aria-hidden />
                        </button>

                        {menuOpen && (
                            <div
                                role="menu"
                                className="absolute right-0 top-full z-[var(--z-dropdown)] mt-1 w-44 animate-fade-in overflow-hidden rounded-lg border border-line bg-surface-raised py-1 shadow-pop"
                            >
                                {isTex && canSetMainEntry && !isMain && (
                                    <MenuItem
                                        icon={Star}
                                        onClick={() => {
                                            setMenuOpen(false);
                                            onSetMainEntry(node);
                                        }}
                                    >
                                        Đặt làm file chính
                                    </MenuItem>
                                )}

                                <MenuItem
                                    icon={Pencil}
                                    onClick={() => {
                                        setMenuOpen(false);
                                        onStartRename(node.id);
                                    }}
                                >
                                    Đổi tên
                                </MenuItem>

                                <MenuItem
                                    icon={Trash2}
                                    tone="danger"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        onDelete(node);
                                    }}
                                >
                                    Xoá
                                </MenuItem>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {isFolder && isOpen && node.children.length > 0 && (
                <FileTree {...props} nodes={node.children} depth={depth + 1} />
            )}

            {isFolder && isOpen && node.children.length === 0 && (
                <p
                    style={{ paddingLeft: indent + 22 }}
                    className="py-1 text-[11.5px] italic text-ink-subtle"
                >
                    trống
                </p>
            )}
        </li>
    );
}

function RenameInput({
    initialValue,
    onSubmit,
    onCancel,
}: {
    initialValue: string;
    onSubmit: (value: string) => void;
    onCancel: () => void;
}) {
    const [value, setValue] = useState(initialValue);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const field = inputRef.current;
        if (!field) {
            return;
        }

        field.focus();
        const dotIndex = initialValue.lastIndexOf('.');
        field.setSelectionRange(0, dotIndex > 0 ? dotIndex : initialValue.length);
    }, [initialValue]);

    const commit = () => {
        const trimmed = value.trim();
        if (!trimmed || trimmed === initialValue) {
            onCancel();
            return;
        }
        onSubmit(trimmed);
    };

    return (
        <input
            ref={inputRef}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onClick={(event) => event.stopPropagation()}
            onBlur={commit}
            onKeyDown={(event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    commit();
                }
                if (event.key === 'Escape') {
                    event.preventDefault();
                    onCancel();
                }
            }}
            className="min-w-0 flex-1 rounded border border-brand bg-surface px-1 py-0.5 text-[13px] text-ink outline-none"
        />
    );
}

function MenuItem({
    icon: Icon,
    children,
    onClick,
    tone = 'default',
}: {
    icon: typeof Pencil;
    children: React.ReactNode;
    onClick: () => void;
    tone?: 'default' | 'danger';
}) {
    return (
        <button
            type="button"
            role="menuitem"
            onClick={onClick}
            className={cn(
                'flex w-full cursor-pointer items-center gap-2.5 px-3 py-1.5 text-left text-[12.5px] font-medium transition-colors',
                tone === 'danger'
                    ? 'text-danger-ink hover:bg-danger-soft'
                    : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
            )}
        >
            <Icon className="size-3.5" aria-hidden />
            {children}
        </button>
    );
}
