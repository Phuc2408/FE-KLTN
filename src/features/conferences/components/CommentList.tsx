'use client';

import { useState } from 'react';
import { MessageSquare, Reply, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { formatRelativeTime } from '@/lib/format';
import type { PaperComment } from '../types/conference.type';
import { conferenceErrorMessage, orderComments } from '../utils/paper';
import { CommentAttachments } from './CommentAttachments';
import { textareaClass } from './Modal';

interface CommentListProps {
    paperId: string;
    comments: PaperComment[];
    activeCommentId: string | null;
    onSelect: (commentId: string) => void;
    /** Optional legacy marker; closing comments is not part of the approval gate. */
    onToggleResolved?: (comment: PaperComment) => void;
    onDelete: (comment: PaperComment) => void;
    onReply?: (comment: PaperComment, text: string) => Promise<void>;
    currentUserId: string | null;
    emptyText: string;
}

export function CommentList({
    paperId, comments, activeCommentId, onSelect, onDelete, onReply, currentUserId, emptyText,
}: CommentListProps) {
    const [replyTo, setReplyTo] = useState<string | null>(null);
    const [draft, setDraft] = useState('');
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const ordered = threadComments(orderComments(comments));
    const byId = new Map(comments.map(comment => [comment.id, comment]));

    const sendReply = async (event: React.FormEvent, comment: PaperComment) => {
        event.preventDefault();
        if (!onReply || !draft.trim()) return;
        setSending(true);
        setError('');
        try {
            await onReply(comment, draft.trim());
            setDraft('');
            setReplyTo(null);
        } catch (failure) {
            setError(conferenceErrorMessage(failure, 'Không gửi được trả lời.'));
        } finally { setSending(false); }
    };

    if (!ordered.length) return (
        <div className="flex flex-col items-center px-6 py-12 text-center">
            <MessageSquare className="size-6 text-ink-subtle" aria-hidden />
            <p className="mt-3 max-w-[240px] text-[13px] leading-relaxed text-ink-muted">{emptyText}</p>
        </div>
    );

    return <div>
        <p className="border-b border-line px-4 py-2.5 text-[12.5px] text-ink-muted">
            {ordered.length} trao đổi · Có thể trả lời mà không gửi PDF mới
        </p>
        <ul className="divide-y divide-line">
            {ordered.map(comment => {
                const parent = comment.parentId ? byId.get(comment.parentId) : undefined;
                return <li key={comment.id} className={cn('px-4 py-3', parent && 'ml-5 border-l-2 border-brand-line',
                    comment.id === activeCommentId ? 'bg-brand-soft/60' : 'hover:bg-surface-muted')}>
                    {parent && <p className="mb-1 text-[11px] text-ink-subtle">Trả lời {parent.author.name}</p>}
                    <button type="button" onClick={() => onSelect(parent?.id ?? comment.id)}
                        className="block w-full cursor-pointer text-left" title="Xem vị trí trên PDF">
                        <span className="block whitespace-pre-wrap text-[13px] leading-relaxed text-ink [overflow-wrap:anywhere]">{comment.text}</span>
                    </button>
                    <CommentAttachments paperId={paperId} attachments={comment.attachments} />
                    <p className="mt-1 text-[11px] text-ink-subtle">
                        {comment.author.name}{comment.authorRole === 'advisor' && ' (giảng viên)'} · trang {comment.page} · {formatRelativeTime(comment.createdAt)}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                        {onReply && <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-brand"
                            onClick={() => { setReplyTo(comment.id === replyTo ? null : comment.id); setDraft(''); setError(''); }}>
                            <Reply className="size-3.5" aria-hidden /> Trả lời
                        </button>}
                        {comment.author.id === currentUserId && <button type="button" onClick={() => onDelete(comment)}
                            aria-label="Xoá góp ý" title="Xoá góp ý" className="ml-auto text-ink-subtle hover:text-danger-ink">
                            <Trash2 className="size-3.5" aria-hidden />
                        </button>}
                    </div>
                    {replyTo === comment.id && <form className="mt-3 space-y-2" onSubmit={event => void sendReply(event, comment)}>
                        <textarea aria-label={`Trả lời ${comment.author.name}`} value={draft} maxLength={4000} rows={3}
                            onChange={event => setDraft(event.target.value)} className={textareaClass} required />
                        {error && <p role="alert" className="text-xs text-danger-ink">{error}</p>}
                        <Button type="submit" size="sm" loading={sending} disabled={!draft.trim() || sending}>Gửi trả lời</Button>
                    </form>}
                </li>;
            })}
        </ul>
    </div>;
}

/** Keep replies beside their original message while retaining every legacy comment. */
function threadComments(comments: PaperComment[]): PaperComment[] {
    const ids = new Set(comments.map(comment => comment.id));
    const children = new Map<string, PaperComment[]>();
    for (const comment of comments) {
        if (comment.parentId) children.set(comment.parentId, [...(children.get(comment.parentId) ?? []), comment]);
    }
    const pending = comments.filter(comment => !comment.parentId || !ids.has(comment.parentId)).reverse();
    const result: PaperComment[] = [];
    const seen = new Set<string>();
    while (pending.length) {
        const comment = pending.pop()!;
        if (seen.has(comment.id)) continue;
        seen.add(comment.id);
        result.push(comment);
        pending.push(...[...(children.get(comment.id) ?? [])].reverse());
    }
    return [...result, ...comments.filter(comment => !seen.has(comment.id))];
}
