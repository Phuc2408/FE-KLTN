'use client';

import { useState } from 'react';
import { CheckCircle2, Circle, MessageSquare, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatRelativeTime } from '@/lib/format';
import type { PaperComment } from '../types/conference.type';
import { orderComments } from '../utils/paper';
import { CommentAttachments } from './CommentAttachments';

interface CommentListProps {
    paperId: string;
    comments: PaperComment[];
    activeCommentId: string | null;
    onSelect: (commentId: string) => void;
    onToggleResolved: (comment: PaperComment) => void;
    onDelete: (comment: PaperComment) => void;
    currentUserId: string | null;
    emptyText: string;
}

export function CommentList({
    paperId,
    comments,
    activeCommentId,
    onSelect,
    onToggleResolved,
    onDelete,
    currentUserId,
    emptyText,
}: CommentListProps) {
    const [showResolved, setShowResolved] = useState(true);
    const ordered = orderComments(comments);
    const openCount = ordered.filter((comment) => !comment.resolved).length;
    const visible = showResolved ? ordered : ordered.filter((comment) => !comment.resolved);

    if (ordered.length === 0) {
        return (
            <div className="flex flex-col items-center px-6 py-12 text-center">
                <span className="grid size-12 place-items-center rounded-xl border border-line bg-canvas-accent text-ink-subtle">
                    <MessageSquare className="size-5" aria-hidden />
                </span>
                <p className="mt-3 max-w-[240px] text-[13px] leading-relaxed text-ink-muted">{emptyText}</p>
            </div>
        );
    }

    return (
        <div>
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
                <p className="text-[12.5px] text-ink-muted">
                    <strong className="text-ink">{openCount}</strong> chưa xử lý · {ordered.length} góp ý
                </p>
                <label className="flex cursor-pointer items-center gap-1.5 text-[12px] text-ink-muted">
                    <input
                        type="checkbox"
                        checked={showResolved}
                        onChange={(event) => setShowResolved(event.target.checked)}
                        className="accent-[var(--color-brand)]"
                    />
                    Hiện đã xử lý
                </label>
            </div>

            <ul className="divide-y divide-line">
                {visible.map((comment) => {
                    const number = ordered.indexOf(comment) + 1;
                    const active = comment.id === activeCommentId;

                    return (
                        <li
                            key={comment.id}
                            className={cn(
                                'px-4 py-3 transition-colors',
                                active ? 'bg-brand-soft/60' : 'hover:bg-surface-muted'
                            )}
                        >
                            <div className="flex items-start gap-3">
                                <button
                                    type="button"
                                    onClick={() => onSelect(comment.id)}
                                    title="Xem vị trí trên PDF"
                                    className={cn(
                                        'mt-0.5 grid size-6 shrink-0 cursor-pointer place-items-center rounded-full rounded-bl-none text-[11px] font-bold',
                                        comment.resolved ? 'bg-ink-subtle text-white' : 'bg-danger text-danger-fg'
                                    )}
                                >
                                    {number}
                                </button>

                                <div className="min-w-0 flex-1">
                                    <button
                                        type="button"
                                        onClick={() => onSelect(comment.id)}
                                        className="block w-full cursor-pointer text-left"
                                    >
                                        <span
                                            className={cn(
                                                'block whitespace-pre-wrap text-[13px] leading-relaxed [overflow-wrap:anywhere]',
                                                comment.resolved ? 'text-ink-subtle line-through' : 'text-ink'
                                            )}
                                        >
                                            {comment.text}
                                        </span>
                                    </button>
                                    <CommentAttachments paperId={paperId} attachments={comment.attachments} />
                                    <p className="mt-1 text-[11px] text-ink-subtle">
                                        {comment.author.name}
                                        {comment.authorRole === 'advisor' && ' (thầy/cô)'} · trang {comment.page} ·{' '}
                                        {formatRelativeTime(comment.createdAt)}
                                    </p>

                                    <div className="mt-1.5 flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => onToggleResolved(comment)}
                                            className={cn(
                                                'inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11.5px] font-medium transition-colors',
                                                comment.resolved
                                                    ? 'text-brand hover:bg-brand-soft'
                                                    : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                                            )}
                                        >
                                            {comment.resolved ? (
                                                <CheckCircle2 className="size-3.5" aria-hidden />
                                            ) : (
                                                <Circle className="size-3.5" aria-hidden />
                                            )}
                                            {comment.resolved ? 'Đã xử lý' : 'Đánh dấu đã sửa'}
                                        </button>

                                        {comment.author.id === currentUserId && (
                                            <button
                                                type="button"
                                                onClick={() => onDelete(comment)}
                                                aria-label="Xoá góp ý"
                                                title="Xoá góp ý"
                                                className="ml-auto grid size-6 cursor-pointer place-items-center rounded text-ink-subtle transition-colors hover:bg-danger-soft hover:text-danger-ink"
                                            >
                                                <Trash2 className="size-3.5" aria-hidden />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
