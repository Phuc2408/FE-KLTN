'use client';

import { memo, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
    AlertCircle,
    CheckCircle2,
    ChevronLeft,
    Cloud,
    CloudOff,
    Download,
    FileText,
    Loader2,
    Pencil,
    Play,
    Share2,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { cn } from '@/lib/cn';
import { pdfFileName } from '@/lib/format';
import type { CollaborationPeer, CollaborationStatus } from '@/features/collaboration';
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useT } from '@/lib/i18n';

interface HeaderProps {
    projectName: string;
    filename: string;
    isCompiling: boolean;
    onCompile: () => void | Promise<void>;
    pdfUrl: string | null;
    compileStatus?: 'idle' | 'compiling' | 'success' | 'error';
    collaborationStatus?: CollaborationStatus;
    collaborationPeers?: CollaborationPeer[];
    collaborationError?: string | null;
    canCompile?: boolean;
    canRenameProject?: boolean;
    onRenameProject?: (title: string) => Promise<void>;
    canOpenSharing?: boolean;
    onOpenSharing?: () => void;
}

function Header({
    projectName,
    filename,
    isCompiling,
    onCompile,
    pdfUrl,
    compileStatus = 'idle',
    collaborationStatus = 'disabled',
    collaborationPeers = [],
    collaborationError = null,
    canCompile = true,
    canRenameProject = false,
    onRenameProject,
    canOpenSharing = false,
    onOpenSharing,
}: HeaderProps) {
    const { t } = useT();
    const [isRenamingProject, setIsRenamingProject] = useState(false);
    const [projectTitleDraft, setProjectTitleDraft] = useState(projectName);
    const [isSavingProjectTitle, setIsSavingProjectTitle] = useState(false);
    const [renameError, setRenameError] = useState<string | null>(null);
    const projectTitleInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!isRenamingProject) {
            setProjectTitleDraft(projectName);
        }
    }, [isRenamingProject, projectName]);

    useEffect(() => {
        if (isRenamingProject) {
            projectTitleInputRef.current?.focus();
            projectTitleInputRef.current?.select();
        }
    }, [isRenamingProject]);

    const commitProjectTitle = async () => {
        const nextTitle = projectTitleDraft.trim();
        if (!nextTitle) {
            setRenameError(t("The project name cannot be empty."));
            projectTitleInputRef.current?.focus();
            return;
        }

        if (nextTitle === projectName || !onRenameProject) {
            setIsRenamingProject(false);
            setRenameError(null);
            return;
        }

        setIsSavingProjectTitle(true);
        setRenameError(null);
        try {
            await onRenameProject(nextTitle);
            setIsRenamingProject(false);
        } catch (error) {
            setRenameError(error instanceof Error ? error.message : t("Could not rename the project."));
            projectTitleInputRef.current?.focus();
        } finally {
            setIsSavingProjectTitle(false);
        }
    };

    // Below md only the two outer groups are visible, so flex + space-between is
    // right. From md up the file chip appears and needs to sit on the true centre,
    // which takes three equal-weight columns. `minmax(0,1fr)` rather than `1fr` so
    // a long project name truncates instead of widening its column and shoving the
    // chip sideways.
    return (
        <header className="z-[var(--z-header)] flex h-14 shrink-0 items-center justify-between gap-4 border-b border-chrome-line bg-chrome px-3 sm:px-4 md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            {/* Left: back + identity */}
            <div className="flex min-w-0 items-center gap-2">
                <Link
                    href="/dashboard"
                    aria-label={t("Back to projects")}
                    title={t("Back to projects")}
                    className="grid size-8 shrink-0 place-items-center rounded text-chrome-ink transition-colors hover:bg-canvas-accent hover:text-brand"
                >
                    <ChevronLeft className="size-5" aria-hidden />
                </Link>

                <Logo size="sm" markOnly className="shrink-0" />

                <div className="ml-1 hidden min-w-0 flex-col leading-tight sm:flex">
                    {isRenamingProject ? (
                        <input
                            ref={projectTitleInputRef}
                            value={projectTitleDraft}
                            disabled={isSavingProjectTitle}
                            aria-label={t("Project name")}
                            aria-invalid={Boolean(renameError)}
                            title={renameError || t("Enter to save · Escape to cancel")}
                            maxLength={120}
                            onChange={(event) => setProjectTitleDraft(event.target.value)}
                            onBlur={() => void commitProjectTitle()}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    event.currentTarget.blur();
                                }
                                if (event.key === 'Escape') {
                                    event.preventDefault();
                                    setProjectTitleDraft(projectName);
                                    setRenameError(null);
                                    setIsRenamingProject(false);
                                }
                            }}
                            className="h-6 min-w-24 max-w-48 rounded border border-brand bg-surface px-1.5 text-[13px] font-semibold text-ink outline-none ring-2 ring-[var(--brand-ring)] disabled:cursor-wait"
                        />
                    ) : (
                        <button
                            type="button"
                            disabled={!canRenameProject || !onRenameProject}
                            onClick={() => {
                                setProjectTitleDraft(projectName);
                                setRenameError(null);
                                setIsRenamingProject(true);
                            }}
                            title={canRenameProject ? t("Rename project") : undefined}
                            className="group/title flex min-w-0 items-center gap-1 text-left text-[13px] font-semibold text-ink disabled:cursor-default"
                        >
                            <span className="truncate">{projectName || t("Untitled project")}</span>
                            {canRenameProject && (
                                <Pencil
                                    className="size-3 shrink-0 opacity-0 transition-opacity group-hover/title:opacity-60 group-focus-visible/title:opacity-60"
                                    aria-hidden
                                />
                            )}
                        </button>
                    )}
                    <span className="text-[11px] text-ink-subtle">{t("FTISU · LaTeX Studio")}</span>
                </div>
            </div>

            {/* Centre: active file + last compile result */}
            <div className="hidden min-w-0 items-center gap-2 md:flex md:justify-self-center">
                {filename && (
                    <div className="flex items-center gap-2 rounded border border-line bg-canvas-accent px-3 py-1.5 text-[13px] font-medium text-ink-muted">
                        <FileText className="size-3.5 text-brand" aria-hidden />
                        <span className="max-w-[220px] truncate">{filename}</span>
                    </div>
                )}

                {compileStatus === 'success' && (
                    <span className="flex items-center gap-1.5 rounded border border-emerald-600 bg-white px-2.5 py-1.5 text-[12px] font-medium text-emerald-700">
                        <CheckCircle2 className="size-3.5" aria-hidden />{t("Compiled")}</span>
                )}

                {compileStatus === 'error' && (
                    <span className="flex items-center gap-1.5 rounded bg-danger-soft px-2.5 py-1.5 text-[12px] font-medium text-danger-ink">
                        <AlertCircle className="size-3.5" aria-hidden />{t("Compile error")}</span>
                )}

                {collaborationStatus !== 'disabled' && (
                    <CollaborationStatusBadge
                        status={collaborationStatus}
                        error={collaborationError}
                    />
                )}
            </div>

            {/* Right: actions */}
            <div className="flex shrink-0 items-center gap-2 md:justify-self-end">
                {collaborationPeers.length > 0 && (
                    <div
                        className="hidden items-center -space-x-1.5 sm:flex"
                        aria-label={collaborationPeers.length === 1 ? t("1 person has the document open") : t("{count} people have the document open", { count: collaborationPeers.length })}
                    >
                        {collaborationPeers.slice(0, 4).map((peer) => (
                            <span
                                key={peer.clientId}
                                title={peer.isCurrentUser ? t("{name} (you)", { name: peer.name }) : peer.name}
                                className="grid size-7 place-items-center rounded-full border-2 border-chrome text-[10px] font-bold text-white"
                                style={{ backgroundColor: peer.color }}
                            >
                                {getInitials(peer.name)}
                            </span>
                        ))}
                        {collaborationPeers.length > 4 && (
                            <span className="grid size-7 place-items-center rounded-full border-2 border-chrome bg-canvas-accent text-[10px] font-bold text-ink-muted">
                                +{collaborationPeers.length - 4}
                            </span>
                        )}
                    </div>
                )}

                <LanguageSwitcher />

                {canOpenSharing && onOpenSharing && (
                    <button
                        type="button"
                        onClick={onOpenSharing}
                        title={t("Share and manage access")}
                        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:border-brand hover:text-brand"
                    >
                        <Share2 className="size-4" aria-hidden />
                        <span className="hidden xl:inline">{t("Share")}</span>
                    </button>
                )}

                <button
                    type="button"
                    onClick={onCompile}
                    disabled={isCompiling || !canCompile}
                    title={!canCompile ? t("Wait for the realtime document to sync before compiling") : t("Compile (Ctrl+S)")}
                    aria-keyshortcuts="Control+s Meta+s"
                    aria-busy={isCompiling || undefined}
                    className={cn(
                        'inline-flex h-9 min-w-[112px] cursor-pointer items-center justify-center gap-2 rounded px-4 text-[13px] font-semibold text-brand-ink transition-all duration-200',
                        isCompiling || !canCompile
                            ? 'cursor-wait bg-brand/70'
                            : 'bg-brand hover:opacity-90'
                    )}
                >
                    {isCompiling ? (
                        <span
                            className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                            aria-hidden
                        />
                    ) : (
                        <Play className="size-4" fill="currentColor" aria-hidden />
                    )}
                    {isCompiling ? t("Building…") : t("Compile")}
                </button>

                {pdfUrl ? (
                    <a
                        href={pdfUrl}
                        // The URL is a blob: address, whose random id would become the file name.
                        download={pdfFileName(projectName)}
                        title={t("Download PDF")}
                        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:border-brand hover:text-brand"
                    >
                        <Download className="size-4" aria-hidden />
                        <span className="hidden sm:inline">{t("PDF")}</span>
                    </a>
                ) : (
                    <span
                        title={t("Compile the document first")}
                        aria-disabled
                        className="inline-flex h-9 cursor-not-allowed items-center gap-2 rounded border border-line bg-surface px-3 text-[13px] font-medium text-ink-subtle opacity-60"
                    >
                        <Download className="size-4" aria-hidden />
                        <span className="hidden sm:inline">{t("PDF")}</span>
                    </span>
                )}
            </div>
        </header>
    );
}

/** Nothing here changes while the user types, so skip those renders. */
export default memo(Header);

const getInitials = (name: string) => name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '?';

function CollaborationStatusBadge({
    status,
    error,
}: {
    status: CollaborationStatus;
    error: string | null;
}) {
    const { t } = useT();
    const connecting = status === 'connecting' || status === 'connected';
    const failed = status === 'offline' || status === 'unauthorized' || status === 'error';
    const label = {
        connecting: t("Connecting"),
        connected: t("Connecting"),
        syncing: t("Syncing"),
        synced: t("Synced"),
        offline: t("Offline"),
        unauthorized: t("No access"),
        error: t("Sync error"),
        disabled: '',
    }[status];
    const Icon = connecting ? Loader2 : failed ? CloudOff : Cloud;

    return (
        <span
            title={error || label}
            className={cn(
                'hidden items-center gap-1.5 rounded px-2.5 py-1.5 text-[12px] font-medium xl:flex',
                failed ? 'bg-danger-soft text-danger-ink' : 'bg-brand-soft text-brand-soft-ink'
            )}
        >
            <Icon className={cn('size-3.5', connecting && 'animate-spin')} aria-hidden />
            {label}
        </span>
    );
}
