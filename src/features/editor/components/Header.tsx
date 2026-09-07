'use client';

import Link from 'next/link';
import { AlertCircle, CheckCircle2, ChevronLeft, Download, FileText, Play } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { cn } from '@/lib/cn';

interface HeaderProps {
    projectName: string;
    filename: string;
    isCompiling: boolean;
    onCompile: () => void | Promise<void>;
    pdfUrl: string | null;
    compileStatus?: 'idle' | 'compiling' | 'success' | 'error';
}

export default function Header({
    projectName,
    filename,
    isCompiling,
    onCompile,
    pdfUrl,
    compileStatus = 'idle',
}: HeaderProps) {
    // Below md only the two outer groups are visible, so flex + space-between is
    // right. From md up the file chip appears and needs to sit on the true centre,
    // which takes three equal-weight columns. `minmax(0,1fr)` rather than `1fr` so
    // a long project name truncates instead of widening its column and shoving the
    // chip sideways.
    return (
        <header className="z-[var(--z-header)] flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-3 shadow-soft sm:px-4 md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            {/* Left: back + identity */}
            <div className="flex min-w-0 items-center gap-2">
                <Link
                    href="/dashboard"
                    aria-label="Back to projects"
                    title="Back to projects"
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                >
                    <ChevronLeft className="size-5" aria-hidden />
                </Link>

                <Logo size="sm" markOnly className="shrink-0" />

                <div className="ml-1 hidden min-w-0 flex-col leading-tight sm:flex">
                    <span className="truncate text-[13px] font-semibold text-ink">
                        {projectName || 'Untitled project'}
                    </span>
                    <span className="text-[11px] text-ink-subtle">LaTeX Studio</span>
                </div>
            </div>

            {/* Centre: active file + last compile result */}
            <div className="hidden min-w-0 items-center gap-2 md:flex md:justify-self-center">
                {filename && (
                    <div className="flex items-center gap-2 rounded-lg border border-line bg-surface-muted px-3 py-1.5 text-[13px] font-medium text-ink-muted">
                        <FileText className="size-3.5 text-brand" aria-hidden />
                        <span className="max-w-[220px] truncate">{filename}</span>
                    </div>
                )}

                {compileStatus === 'success' && (
                    <span className="flex items-center gap-1.5 rounded-lg bg-brand-soft px-2.5 py-1.5 text-[12px] font-medium text-brand-soft-ink">
                        <CheckCircle2 className="size-3.5" aria-hidden />
                        Đã dựng
                    </span>
                )}

                {compileStatus === 'error' && (
                    <span className="flex items-center gap-1.5 rounded-lg bg-danger-soft px-2.5 py-1.5 text-[12px] font-medium text-danger-ink">
                        <AlertCircle className="size-3.5" aria-hidden />
                        Lỗi biên dịch
                    </span>
                )}
            </div>

            {/* Right: actions */}
            <div className="flex shrink-0 items-center gap-2 md:justify-self-end">
                <button
                    type="button"
                    onClick={onCompile}
                    disabled={isCompiling}
                    aria-busy={isCompiling || undefined}
                    className={cn(
                        'inline-flex h-9 min-w-[112px] cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-[13px] font-semibold text-brand-ink shadow-soft transition-all',
                        isCompiling
                            ? 'cursor-wait bg-brand/70'
                            : 'bg-brand hover:bg-brand-hover active:scale-[0.985]'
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
                    {isCompiling ? 'Building…' : 'Compile'}
                </button>

                {pdfUrl ? (
                    <a
                        href={pdfUrl}
                        download
                        title="Download PDF"
                        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:border-ink-subtle hover:bg-surface-muted"
                    >
                        <Download className="size-4" aria-hidden />
                        <span className="hidden sm:inline">PDF</span>
                    </a>
                ) : (
                    <span
                        title="Compile the document first"
                        aria-disabled
                        className="inline-flex h-9 cursor-not-allowed items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-ink-subtle opacity-60"
                    >
                        <Download className="size-4" aria-hidden />
                        <span className="hidden sm:inline">PDF</span>
                    </span>
                )}
            </div>
        </header>
    );
}
