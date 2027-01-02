'use client';

import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Reply, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { formatRelativeTime } from '@/lib/format';
import type { PaperComment } from '../types/conference.type';
import { conferenceErrorMessage } from '../utils/paper';
import { commentRootId, commentThreads } from '../utils/comment-threads';
import { CommentAttachments } from './CommentAttachments';
import { textareaClass } from './Modal';
import { useT } from '@/lib/i18n';

interface CommentListProps {
    paperId: string;
    comments: PaperComment[];
    activeCommentId: string | null;
    onSelect: (commentId: string) => void;
    onToggleResolved?: (comment: PaperComment) => void;
    onDelete: (comment: PaperComment) => void;
    onReply?: (comment: PaperComment, text: string) => Promise<void>;
    currentUserId: string | null;
    emptyText: string;
}

export function CommentList({
    paperId,
    comments,
    activeCommentId,
    onSelect,
    onDelete,
    onReply,
    currentUserId,
    emptyText,
}: CommentListProps) {
    const { t, locale } = useT();
    const [replyTo, setReplyTo] = useState<string | null>(null);
    const [drafts, setDrafts] = useState<Record<string, string>>({});
    const [sending, setSending] = useState<string | null>(null);
    const [error, setError] = useState<{ id: string; text: string } | null>(null);
    const cards = useRef(new Map<string, HTMLLIElement>());
    const replyFields = useRef(new Map<string, HTMLTextAreaElement>());
    const threads = commentThreads(comments);
    const pinNumbers = new Map(threads.filter(({ root }) => root.page !== null).map(({ root }, index) => [root.id, index + 1]));
    const selectedRoot = commentRootId(comments, activeCommentId);
    const sendingRef = useRef(false);
    const answered = new Set(comments.map((comment) => comment.parentId));

    useEffect(() => {
        if (selectedRoot) cards.current.get(selectedRoot)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, [selectedRoot, comments]);
    useEffect(() => {
        if (replyTo) replyFields.current.get(replyTo)?.focus();
    }, [replyTo]);

    const sendReply = async (event: React.FormEvent, root: PaperComment) => {
        event.preventDefault();
        const text = drafts[root.id]?.trim();
        if (!onReply || !text || sendingRef.current) return;
        sendingRef.current = true;
        setSending(root.id);
        setError(null);
        try {
            await onReply(root, text);
            setDrafts((current) => ({ ...current, [root.id]: '' }));
            setReplyTo(null);
        } catch (failure) {
            setError({ id: root.id, text: conferenceErrorMessage(failure, t("Could not send the reply.")) });
        } finally {
            sendingRef.current = false;
            setSending(null);
        }
    };
    if (!threads.length)
        return (
            <div className="flex flex-col items-center px-6 py-12 text-center">
                <MessageSquare className="size-8 text-ink-subtle" aria-hidden />
                <p className="mt-3 max-w-[260px] text-[13px] leading-relaxed text-ink-muted">{emptyText}</p>
            </div>
        );

    return (
        <div className="bg-slate-50/70 pb-3">
            <p className="px-4 py-3 text-xs text-ink-muted">
                {t("{comments} {commentWord} · {replies} {replyWord}", {
                    comments: threads.length,
                    commentWord: threads.length === 1 ? t("comment") : t("comments"),
                    replies: comments.length - threads.length,
                    replyWord: comments.length - threads.length === 1 ? t("reply") : t("replies"),
                })}
            </p>
            <ul className="space-y-3 px-3">
                {threads.map(({ root, replies }) => {
                    const active = root.id === selectedRoot;
                    const expanded = active || replyTo === root.id;
                    return (
                        <li
                            key={root.id}
                            data-comment-thread={root.id}
                            ref={(element) => {
                                if (element) cards.current.set(root.id, element);
                                else cards.current.delete(root.id);
                            }}
                            className={cn(
                                'overflow-hidden rounded-xl border bg-white shadow-2xs transition-colors',
                                active
                                    ? 'border-brand-line ring-1 ring-brand-line'
                                    : 'border-line hover:border-brand-line',
                            )}
                        >
                            <div className="p-3.5">
                                <div className="mb-2 flex items-start gap-2">
                                    <span
                                        aria-hidden
                                        className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand"
                                    >
                                        {initials(root.author.name)}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => onSelect(root.id)}
                                        className="min-w-0 flex-1 text-left"
                                        title={root.page === null ? t("Open discussion") : t("Show on the PDF")}
                                    >
                                        <span className="block text-[13px] font-semibold text-ink">
                                            {root.author.name}
                                        </span>
                                        <span className="block text-[11px] text-ink-subtle">
                                            {root.authorRole === 'advisor' ? `${t("Lecturer")} · ` : ''}
                                            {root.page === null ? `${t("Whole paper")} ·` : t("Page {page} ·", { page: root.page })}{' '}
                                            {formatRelativeTime(root.createdAt, locale)}
                                        </span>
                                    </button>
                                    {root.page === null ? (
                                        <span aria-label={t("Whole paper")} className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                                            <MessageSquare className="size-3.5" aria-hidden />
                                        </span>
                                    ) : <button
                                        type="button"
                                        onClick={() => onSelect(root.id)}
                                        aria-label={t("Show comment {value} on the PDF", { value: pinNumbers.get(root.id) })}
                                        className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-[11px] font-bold text-brand"
                                    >
                                        {pinNumbers.get(root.id)}
                                    </button>}
                                    {root.author.id === currentUserId && (
                                        <DeleteCommentButton
                                            answered={answered.has(root.id)}
                                            onClick={() => onDelete(root)}
                                        />
                                    )}
                                </div>
                                {root.selection && (
                                    <button
                                        type="button"
                                        onClick={() => onSelect(root.id)}
                                        title={t("Show the selected passage on the PDF")}
                                        className="mb-2 block w-full text-left"
                                    >
                                        <blockquote
                                            className={cn(
                                                'rounded-r-lg border-l-2 border-amber-400 bg-amber-50 px-2.5 py-2 text-xs leading-relaxed text-slate-700',
                                                !active && 'line-clamp-3',
                                            )}
                                        >
                                            {root.selection.quote}
                                        </blockquote>
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => onSelect(root.id)}
                                    title={root.page === null ? t("Open discussion") : t("Show on the PDF")}
                                    className="block w-full text-left"
                                >
                                    <span
                                        className={cn(
                                            'block whitespace-pre-wrap text-[13px] leading-relaxed text-ink [overflow-wrap:anywhere]',
                                            !active && 'line-clamp-4',
                                        )}
                                    >
                                        {root.text}
                                    </span>
                                </button>
                                <CommentAttachments paperId={paperId} attachments={root.attachments} />
                                {!expanded && replies.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => onSelect(root.id)}
                                        className="mt-2 text-xs font-semibold text-brand"
                                    >
                                        {replies.length === 1 ? t("1 reply") : t("{count} replies", { count: replies.length })}
                                    </button>
                                )}
                                {onReply && !expanded && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setReplyTo(root.id);
                                        }}
                                        className="mt-2 flex items-center gap-1 text-xs font-semibold text-brand"
                                    >
                                        <Reply className="size-3.5" aria-hidden />{t("Reply")}</button>
                                )}
                            </div>
                            {expanded &&
                                replies.map((reply) => (
                                    <div
                                        key={reply.id}
                                        className={cn(
                                            'border-t border-line px-3.5 py-3',
                                            reply.id === activeCommentId ? 'bg-brand-soft/40' : 'bg-surface-muted/30',
                                        )}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="text-xs font-semibold text-ink">
                                                {reply.author.name}
                                                <span className="ml-2 font-normal text-ink-subtle">
                                                    {formatRelativeTime(reply.createdAt, locale)}
                                                </span>
                                            </p>
                                            {reply.author.id === currentUserId && (
                                                <DeleteCommentButton
                                                    answered={answered.has(reply.id)}
                                                    onClick={() => onDelete(reply)}
                                                />
                                            )}
                                        </div>
                                        <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-ink [overflow-wrap:anywhere]">
                                            {reply.text}
                                        </p>
                                        <CommentAttachments paperId={paperId} attachments={reply.attachments} />
                                    </div>
                                ))}
                            {expanded && onReply && (
                                <form
                                    onSubmit={(event) => void sendReply(event, root)}
                                    className="space-y-2 border-t border-line bg-surface-muted/30 p-3"
                                >
                                    <textarea
                                        ref={(element) => {
                                            if (element) replyFields.current.set(root.id, element);
                                            else replyFields.current.delete(root.id);
                                        }}
                                        aria-label={t("Reply to {name}", { name: root.author.name })}
                                        placeholder={t("Reply to this comment…")}
                                        value={drafts[root.id] ?? ''}
                                        rows={2}
                                        maxLength={4000}
                                        disabled={sending === root.id}
                                        onChange={(event) =>
                                            setDrafts((current) => ({ ...current, [root.id]: event.target.value }))
                                        }
                                        className={cn(textareaClass, 'text-[13px]')}
                                        required
                                    />
                                    {error?.id === root.id && (
                                        <p role="alert" className="text-xs text-danger-ink">
                                            {error.text}
                                        </p>
                                    )}
                                    <div className="flex justify-end">
                                        <Button
                                            type="submit"
                                            size="sm"
                                            loading={sending === root.id}
                                            disabled={!drafts[root.id]?.trim() || Boolean(sending)}
                                        >{t("Send reply")}</Button>
                                    </div>
                                </form>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

/** A comment somebody replied to stays, or the replies would lose what they answer. */
function DeleteCommentButton({ answered, onClick }: { answered: boolean; onClick: () => void }) {
    const { t } = useT();
    return (
        <button
            type="button"
            aria-label={t("Delete comment")}
            title={answered ? t("A comment with replies cannot be deleted.") : t("Delete comment")}
            disabled={answered}
            onClick={onClick}
            className="grid size-6 shrink-0 place-items-center rounded text-ink-subtle enabled:hover:bg-danger-soft enabled:hover:text-danger-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
            <Trash2 className="size-3.5" aria-hidden />
        </button>
    );
}

function initials(name: string): string {
    const words = name.trim().split(/\s+/);
    return (words[0]?.[0] ?? '') + (words.length > 1 ? (words.at(-1)?.[0] ?? '') : '');
}
