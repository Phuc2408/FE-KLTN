'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import { PROJECT_ASSET_TYPE } from '../utils/assetFiles';
import { TreeNode } from '../utils/buildFileTree';

interface FileTreeProps {
    nodes: TreeNode[];
    depth?: number;
    /** Path of the folder these nodes are in, from the project root; empty at the top. */
    parentPath?: string;
    selectedNodeId: string | null;
    mainNodeId: string | null;
    expanded: Set<string>;
    renamingId: string | null;
    canSetMainEntry: boolean;
    canManageNodes: boolean;
    /** The folder files dragged from the computer would land in, highlighted. */
    dropTargetId?: string | null;
    onToggleExpand: (id: string) => void;
    onSelect: (node: ProjectNode) => void;
    onStartRename: (id: string) => void;
    onSubmitRename: (id: string, name: string) => void;
    onCancelRename: () => void;
    onDelete: (node: ProjectNode) => void;
    onSetMainEntry: (node: ProjectNode) => void;
}

/** The "…" button's dropdown, or a context menu opened at a point. */
type MenuPlacement = 'anchor' | { x: number; y: number };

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
        parentPath = '',
        selectedNodeId,
        mainNodeId,
        expanded,
        renamingId,
        canSetMainEntry,
        canManageNodes,
        dropTargetId,
        onToggleExpand,
        onSelect,
        onStartRename,
        onSubmitRename,
        onCancelRename,
        onDelete,
        onSetMainEntry,
    } = props;

    /** `fromKeyboard` moves focus into the menu; a pointer leaves it, so nothing is highlighted until hovered. */
    const [menu, setMenu] = useState<{ placement: MenuPlacement; fromKeyboard: boolean } | null>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const rowButtonRef = useRef<HTMLButtonElement>(null);

    const isFolder = node.type === 'folder';
    const isOpen = expanded.has(node.id);
    const isActive = selectedNodeId === node.id;
    const isMain = mainNodeId === node.id;
    const isRenaming = renamingId === node.id;
    const isTex = node.type === 'file' && node.name.toLowerCase().endsWith('.tex');
    const isDropTarget = isFolder && dropTargetId === node.id;
    const canShowMenu = !isRenaming && canManageNodes;
    /** As the backend reports it and `\includegraphics` expects it, e.g. `images/a.png`. */
    const path = parentPath ? `${parentPath}/${node.name}` : node.name;
    const canDragIntoText = node.type === 'asset' && !isRenaming;

    useEffect(() => {
        if (!menu) {
            return;
        }

        const close = () => setMenu(null);
        const handlePointerDown = (event: MouseEvent) => {
            if (!menuRef.current?.contains(event.target as Node)) {
                close();
            }
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                close();
                rowButtonRef.current?.focus();
            }
        };

        document.addEventListener('mousedown', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);
        // A menu fixed at the pointer would drift away from its row on scroll.
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        window.addEventListener('blur', close);
        return () => {
            document.removeEventListener('mousedown', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close);
            window.removeEventListener('blur', close);
        };
    }, [menu]);

    const runFromMenu = (action: () => void) => () => {
        setMenu(null);
        action();
    };

    const openContextMenu = (event: React.MouseEvent) => {
        if (!canShowMenu) {
            return; // the browser's own menu
        }
        event.preventDefault();

        // A right click reports the secondary button; the keyboard's menu key or
        // Shift+F10 does not, and opens under the row with focus in the menu.
        if (event.button !== 2) {
            const rect = rowButtonRef.current?.getBoundingClientRect();
            setMenu({ placement: { x: rect ? rect.left + 24 : 0, y: rect ? rect.bottom : 0 }, fromKeyboard: true });
            return;
        }
        setMenu({ placement: { x: event.clientX, y: event.clientY }, fromKeyboard: false });
    };

    const indent = 8 + depth * 14;

    return (
        <li>
            <div
                data-drop-target={isFolder ? node.id : node.parentId}
                onContextMenu={openContextMenu}
                className={cn(
                    'group relative flex items-center gap-1.5 border-l-2 pr-1 transition-colors',
                    isDropTarget
                        ? 'border-brand bg-brand-soft text-brand-soft-ink ring-1 ring-inset ring-brand'
                        : isActive
                            ? 'border-brand bg-brand-soft text-brand-soft-ink'
                            : 'border-transparent text-ink-muted hover:bg-surface-muted hover:text-ink'
                )}
            >
                <button
                    ref={rowButtonRef}
                    type="button"
                    onClick={() => (isFolder ? onToggleExpand(node.id) : onSelect(node))}
                    // An image dragged into the text is inserted as a figure.
                    draggable={canDragIntoText}
                    onDragStart={canDragIntoText ? (event) => {
                        event.dataTransfer.setData(PROJECT_ASSET_TYPE, path);
                        event.dataTransfer.setData('text/plain', path);
                        event.dataTransfer.effectAllowed = 'copy';
                    } : undefined}
                    title={canDragIntoText ? 'Drag into the text to insert the figure' : undefined}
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
                            title="Main file for compiling"
                            className="ml-auto shrink-0 rounded bg-brand-soft px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-brand-soft-ink"
                        >
                            main
                        </span>
                    )}
                </button>

                {canShowMenu && (
                    <div className="relative shrink-0" ref={menuRef}>
                        <button
                            type="button"
                            // `detail` is 0 when Enter or Space pressed the button.
                            onClick={(event) => setMenu((current) => (
                                current ? null : { placement: 'anchor', fromKeyboard: event.detail === 0 }
                            ))}
                            aria-label={`Options for ${node.name}`}
                            aria-haspopup="menu"
                            aria-expanded={Boolean(menu)}
                            className={cn(
                                'grid size-6 cursor-pointer place-items-center rounded text-ink-subtle transition-all hover:bg-surface hover:text-ink',
                                menu ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
                            )}
                        >
                            <MoreHorizontal className="size-3.5" aria-hidden />
                        </button>

                        {menu && (
                            <NodeMenu
                                placement={menu.placement}
                                focusFirst={menu.fromKeyboard}
                                label={`Options for ${node.name}`}
                            >
                                {isTex && canSetMainEntry && !isMain && (
                                    <MenuItem icon={Star} onClick={runFromMenu(() => onSetMainEntry(node))}>
                                        Set as main file
                                    </MenuItem>
                                )}

                                <MenuItem icon={Pencil} onClick={runFromMenu(() => onStartRename(node.id))}>
                                    Rename
                                </MenuItem>

                                <MenuItem icon={Trash2} tone="danger" onClick={runFromMenu(() => onDelete(node))}>
                                    Delete
                                </MenuItem>
                            </NodeMenu>
                        )}
                    </div>
                )}
            </div>

            {isFolder && isOpen && node.children.length > 0 && (
                <FileTree {...props} nodes={node.children} depth={depth + 1} parentPath={path} />
            )}

            {isFolder && isOpen && node.children.length === 0 && (
                <p
                    data-drop-target={node.id}
                    style={{ paddingLeft: indent + 22 }}
                    className="py-1 text-[11.5px] italic text-ink-subtle"
                >
                    empty
                </p>
            )}
        </li>
    );
}

const MENU_MARGIN = 8;

function NodeMenu({
    placement,
    focusFirst,
    label,
    children,
}: {
    placement: MenuPlacement;
    /** Only for a menu opened from the keyboard: focusing an item marks it as chosen. */
    focusFirst: boolean;
    label: string;
    children: React.ReactNode;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const atPoint = placement !== 'anchor';

    // Keeps a menu opened near the window's edge fully on screen.
    useLayoutEffect(() => {
        const element = ref.current;
        if (!element || placement === 'anchor') {
            return;
        }
        const { width, height } = element.getBoundingClientRect();
        const left = Math.min(placement.x, window.innerWidth - width - MENU_MARGIN);
        const top = placement.y + height > window.innerHeight - MENU_MARGIN
            ? placement.y - height
            : placement.y;
        element.style.left = `${Math.max(MENU_MARGIN, left)}px`;
        element.style.top = `${Math.max(MENU_MARGIN, top)}px`;
    }, [placement]);

    useEffect(() => {
        if (focusFirst) {
            ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
        }
    }, [focusFirst]);

    const moveFocus = (event: React.KeyboardEvent) => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
            return;
        }
        event.preventDefault();
        const items = Array.from(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
        const current = items.indexOf(document.activeElement as HTMLElement);
        const step = event.key === 'ArrowDown' ? 1 : -1;
        items[(current + step + items.length) % items.length]?.focus();
    };

    return (
        <div
            ref={ref}
            role="menu"
            aria-label={label}
            onKeyDown={moveFocus}
            style={atPoint ? { left: placement.x, top: placement.y } : undefined}
            className={cn(
                'z-[var(--z-dropdown)] w-44 animate-fade-in overflow-hidden rounded-lg border border-line bg-surface-raised p-1 shadow-pop',
                atPoint ? 'fixed' : 'absolute right-0 top-full mt-1'
            )}
        >
            {children}
        </div>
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
                // Keyboard focus looks like hover, not the page's brand focus ring.
                'flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[12.5px] font-medium transition-colors focus-visible:outline-none',
                tone === 'danger'
                    ? 'text-danger-ink hover:bg-danger-soft focus-visible:bg-danger-soft'
                    : 'text-ink-muted hover:bg-surface-muted hover:text-ink focus-visible:bg-surface-muted focus-visible:text-ink'
            )}
        >
            <Icon className="size-3.5" aria-hidden />
            {children}
        </button>
    );
}
