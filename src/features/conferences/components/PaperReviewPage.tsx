'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
    CheckCircle2,
    ChevronLeft,
    Download,
    History,
    Loader2,
    MessageSquareText,
    PencilLine,
    RotateCcw,
    Send,
    TriangleAlert,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/stores/useAuthStore';
import { usePaperReview } from '../hooks/usePaperReview';
import type { CommentDraft, Paper, PaperEventType, ReviewDecision } from '../types/conference.type';
import { approvedVersion, conferenceErrorMessage, formatDateTime, latestVersion } from '../utils/paper';
import { CommentList } from './CommentList';
import { BACK_TO_CONFERENCES, ConferenceContent, ConferenceHeader, ConferencePage } from './ConferenceHeader';
import { useConferenceWorkspace } from './ConferenceWorkspace';
import { textareaClass } from './Modal';
import { PaperStatusBadge } from './PaperStatusBadge';
import { canReviewConference } from '@/lib/permissions';
import { ReviewProgress } from './ReviewProgress';
import { CommentComposer } from './CommentComposer';
import { commentRootId } from '../utils/comment-threads';
import { msg, useT } from '@/lib/i18n';

const PdfReviewer = dynamic(() => import('./PdfReviewer'), {
    ssr: false,
    loading: () => (
        <div className="grid h-full place-items-center bg-viewer">
            <Loader2 className="size-6 animate-spin text-white/60" aria-hidden />
        </div>
    ),
});

type SideTab = 'comments' | 'history';

export default function PaperReviewPage({ paperId }: { paperId: string }) {
    const { t } = useT();
    const { administration, basePath } = useConferenceWorkspace();
    const searchParams = useSearchParams();
    const { user } = useAuthStore();
    const review = usePaperReview(paperId);
    const [activeCommentId, setActiveCommentId] = useState<string | null>(searchParams.get('comment'));
    const [sideTab, setSideTab] = useState<SideTab>('comments');
    const [draft, setDraft] = useState<((CommentDraft | { scope: 'paper' }) & { versionId: string }) | null>(null);
    const [commentSaving, setCommentSaving] = useState(false);

    const { conference, paper, role, versionId } = review;
    const currentDraft = draft?.versionId === versionId ? draft : null;
    const currentPdfDraft = currentDraft && !('scope' in currentDraft) ? currentDraft : null;

    // A deep link to a comment opens the version it was left on.
    useEffect(() => {
        const linked = paper?.comments.find((comment) => comment.id === searchParams.get('comment'));
        if (linked) {
            review.setVersionId(linked.versionId);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [paper?.id]);

    if (review.loading) {
        return (
            <ConferencePage back={BACK_TO_CONFERENCES}>
                <div className="grid place-items-center py-32" role="status">
                    <Loader2 className="size-7 animate-spin text-brand" aria-hidden />
                    <span className="sr-only">{t("Loading the paper")}</span>
                </div>
            </ConferencePage>
        );
    }

    if (!conference || !paper || !role) {
        return (
            <ConferencePage back={BACK_TO_CONFERENCES}>
                <ConferenceContent className="py-16">
                    <StatusMessage type="error" text={review.error ?? t("Paper not found.")} />
                </ConferenceContent>
            </ConferencePage>
        );
    }

    const isAdvisor = canReviewConference(conference, user);
    const canDiscuss = isAdvisor || role === 'student';
    const latest = latestVersion(paper);
    const viewingLatest = latest?.id === versionId;
    const versionComments = paper.comments.filter((comment) => comment.versionId === versionId);
    const activeRootId = commentRootId(versionComments, activeCommentId);

    return (
        // On wide screens the PDF and the comments fit the screen and scroll on their own,
        // so the page never grows a scrollbar beside the header. Stacked on a narrow
        // screen they need the page to scroll.
        <div
            className={cn(
                'flex flex-col bg-canvas lg:overflow-hidden',
                // Below the admin header (4rem) and the main padding (2 × 1.5rem).
                administration ? 'h-[calc(100dvh-7rem)] min-h-[32rem]' : 'h-dvh',
            )}
        >
            {/* In the administration the back link joins the title bar instead of taking a row of its own. */}
            {!administration && <ConferenceHeader back={{ href: `/conferences/${conference.id}`, label: t("Back to the conference") }} />}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line bg-surface px-4 py-2 sm:px-5">
                {administration && (
                    <Link
                        href={`${basePath}/${conference.id}`}
                        aria-label={t("Back to the conference")}
                        title={t("Back to the conference")}
                        className="grid size-8 shrink-0 place-items-center rounded-lg border border-line text-ink-muted transition-colors hover:border-brand-line hover:bg-canvas-accent hover:text-brand"
                    >
                        <ChevronLeft className="size-4" aria-hidden />
                    </Link>
                )}
                <div className="min-w-0 flex-1 basis-64">
                    <h1 className="truncate text-[15px] font-bold leading-snug text-ink" title={paper.title}>{paper.title}</h1>
                    <p className="truncate text-xs text-ink-muted">
                        {conference.name} · {paper.groupName} · {paper.memberEmails.join(', ')}
                    </p>
                </div>
                <PaperStatusBadge status={paper.status} />

                <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center gap-2">
                    {paper.versions.length > 0 && (
                        <label className="flex min-w-0 max-w-full items-center gap-2 text-[13px] text-ink-muted">
                            <span className="shrink-0 whitespace-nowrap">{t("Version")}</span>
                            <Select
                                size="md"
                                label={t("Version")}
                                value={versionId ?? ''}
                                disabled={commentSaving}
                                onChange={(id) => {
                                    review.setVersionId(id);
                                    setActiveCommentId(null);
                                    setDraft(null);
                                }}
                                className="min-w-0 max-w-full"
                                options={[...paper.versions].reverse().map((version) => ({
                                    value: version.id,
                                    label: `v${version.number}`
                                        + (version.id === latest?.id ? ` ${t("(latest)")}` : '')
                                        + (version.id === paper.approvedVersionId ? ` ${t("✓ approved")}` : '')
                                        + (version.pageCount ? ` · ${version.pageCount === 1 ? t("1 page") : t("{count} pages", { count: version.pageCount })}` : '')
                                        + ` — ${formatDateTime(version.submittedAt)}`,
                                }))}
                            />
                        </label>
                    )}
                    {role === 'student' && (
                        <Link
                            href={`/editor/${paper.projectId}`}
                            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:border-brand hover:bg-canvas-accent"
                        >
                            <PencilLine className="size-4" aria-hidden />{t("Edit in the editor")}</Link>
                    )}
                </div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                <div id="review-pdf" className="min-h-[60vh] min-w-0 flex-1 scroll-mt-24 lg:min-h-0">
                    {review.pdfError ? (
                        <div className="grid h-full place-items-center bg-viewer px-6 text-center text-sm text-white/70">
                            {review.pdfError}
                        </div>
                    ) : (
                        <PdfReviewer
                            key={versionId ?? 'none'}
                            file={review.pdf}
                            comments={versionComments.filter((comment) => !comment.parentId)}
                            activeCommentId={activeRootId}
                            onSelectComment={(commentId) => {
                                setActiveCommentId(commentId);
                                if (commentId) setSideTab('comments');
                            }}
                            canComment={isAdvisor && !commentSaving}
                            draft={isAdvisor ? currentPdfDraft : null}
                            onDraft={(selection) => {
                                if (!isAdvisor || !versionId || commentSaving) return;
                                setDraft({ ...selection, versionId });
                                setActiveCommentId(null);
                                setSideTab('comments');
                            }}
                        />
                    )}
                </div>

                <aside className="flex min-h-0 w-full shrink-0 flex-col border-l border-line bg-surface lg:w-[380px]">
                    <ReviewProgress conference={conference} paper={paper} />
                    <div className="flex shrink-0 gap-1 border-b border-line px-3 py-2">
                        <SideTabButton active={sideTab === 'comments'} onClick={() => setSideTab('comments')}>
                            <MessageSquareText className="size-4" aria-hidden />{" "}{t("Comments")}</SideTabButton>
                        <SideTabButton active={sideTab === 'history'} onClick={() => setSideTab('history')}>
                            <History className="size-4" aria-hidden />{" "}{t("History")}</SideTabButton>
                        <a href="#review-pdf" className="ml-auto self-center rounded px-2 py-1 text-xs font-semibold text-brand lg:hidden">{t("View PDF")}</a>
                    </div>

                    {review.error && <StatusMessage type="error" text={review.error} className="m-3" />}

                    <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto">
                        {sideTab === 'comments' ? (
                            <>
                                {isAdvisor && versionId && (
                                    <div className="border-b border-line p-3">
                                        <Button fullWidth variant="secondary" disabled={commentSaving}
                                            onClick={() => {
                                                setDraft({ scope: 'paper', versionId });
                                                setActiveCommentId(null);
                                            }}>
                                            <MessageSquareText className="size-4" aria-hidden />{t("General feedback")}
                                        </Button>
                                        <p className="mt-2 text-xs text-ink-subtle">{t("Discuss the whole paper without pinning a spot. This does not change the review decision.")}</p>
                                    </div>
                                )}
                                {isAdvisor && currentDraft && (
                                    <div className="p-3">
                                        <CommentComposer
                                            key={`${currentDraft.versionId}-${'scope' in currentDraft ? 'paper' : 'page'}`}
                                            general={'scope' in currentDraft}
                                            quote={currentPdfDraft?.selection?.quote}
                                            page={currentPdfDraft?.page}
                                            onCancel={() => setDraft(null)}
                                            onSave={async (text, images) => {
                                                setCommentSaving(true);
                                                try {
                                                    const comment = await review.addComment({
                                                        ...currentDraft,
                                                        text,
                                                        images,
                                                    });
                                                    setDraft(null);
                                                    setActiveCommentId(comment?.id ?? null);
                                                } finally {
                                                    setCommentSaving(false);
                                                }
                                            }}
                                        />
                                    </div>
                                )}
                                {(!isAdvisor || !currentDraft || versionComments.length > 0) && <CommentList
                                    paperId={paper.id}
                                    comments={versionComments}
                                    activeCommentId={activeCommentId}
                                    onSelect={setActiveCommentId}
                                    onToggleResolved={(comment) => void review.toggleResolved(comment)}
                                    onDelete={(comment) => void review.deleteComment(comment)}
                                    onReply={canDiscuss ? review.reply : undefined}
                                    currentUserId={user?.id ?? null}
                                    emptyText={
                                        paper.versions.length === 0
                                            ? t("The group has not submitted a version yet.")
                                            : isAdvisor
                                              ? t("Select a passage on the PDF, then choose Add comment. Pin a spot instead to comment on a figure or table.")
                                              : t("No comments on this version yet.")
                                    }
                                />}
                            </>
                        ) : (
                            <HistoryList paper={paper} />
                        )}
                    </div>

                    <div className="shrink-0 border-t border-line p-4">
                        {isAdvisor ? (
                            <AdvisorActions
                                paper={paper}
                                viewingLatest={viewingLatest}
                                onReview={review.review}
                                onDownload={review.downloadFinal}
                                onMarkSubmitted={review.markSubmitted}
                            />
                        ) : (
                            <StudentStatus paper={paper} />
                        )}
                    </div>
                </aside>
            </div>
        </div>
    );
}

function SideTabButton({
    active,
    onClick,
    children,
}: {
    active: boolean;
    onClick: () => void;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-current={active ? 'page' : undefined}
            className={cn(
                'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-colors',
                active ? 'bg-brand-soft text-brand-soft-ink' : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
            )}
        >
            {children}
        </button>
    );
}

function AdvisorActions({
    paper,
    viewingLatest,
    onReview,
    onDownload,
    onMarkSubmitted,
}: {
    paper: Paper;
    viewingLatest: boolean;
    onReview: (decision: ReviewDecision, note: string) => Promise<void>;
    onDownload: () => Promise<void>;
    onMarkSubmitted: () => Promise<void>;
}) {
    const { t } = useT();
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState<ReviewDecision | 'download' | 'submitted' | null>(null);
    const [error, setError] = useState<string | null>(null);
    const latest = latestVersion(paper);
    const approved = approvedVersion(paper);

    const decide = async (decision: ReviewDecision) => {
        setBusy(decision);
        setError(null);
        try {
            await onReview(decision, note);
            setNote('');
        } catch (reviewError) {
            setError(conferenceErrorMessage(reviewError));
        } finally {
            setBusy(null);
        }
    };

    const download = async () => {
        setBusy('download');
        setError(null);
        try {
            await onDownload();
        } catch (downloadError) {
            setError(conferenceErrorMessage(downloadError, t("Could not download the final version.")));
        } finally {
            setBusy(null);
        }
    };

    const markSubmitted = async () => {
        setBusy('submitted');
        setError(null);
        try {
            await onMarkSubmitted();
        } catch (failure) {
            setError(conferenceErrorMessage(failure, t("Could not mark the paper as submitted.")));
        } finally {
            setBusy(null);
        }
    };

    if ((paper.status === 'approved' || paper.status === 'completed') && approved) {
        const completed = paper.status === 'completed';
        return (
            <div>
                <p className="flex items-center gap-2 text-[13px] font-semibold text-brand">
                    <CheckCircle2 className="size-4" aria-hidden />
                    {completed
                        ? t("Submitted · FINAL PDF v{number}", { number: approved.number })
                        : t("Every lecturer approved v{number}", { number: approved.number })}
                </p>
                {!completed && (
                    <p className="mt-1 text-xs text-ink-muted">{t("Download the PDF and submit it on the conference website, then click Mark as submitted in AIO.")}</p>
                )}
                <Button
                    fullWidth
                    variant={completed ? 'secondary' : 'primary'}
                    className="mt-3"
                    onClick={() => void download()}
                    loading={busy === 'download'}
                >
                    {busy !== 'download' && <Download className="size-4" aria-hidden />}
                    {completed ? t("Download the final PDF again") : t("Download the final PDF")}
                </Button>
                {!completed && (
                    <Button
                        fullWidth
                        variant="secondary"
                        className="mt-2"
                        loading={busy === 'submitted'}
                        disabled={busy !== null || !viewingLatest}
                        onClick={() => void markSubmitted()}
                    >{t("Mark v{number} as submitted", { number: approved.number })}</Button>
                )}
                {error && <p className="mt-2 text-xs font-medium text-danger-ink">{t(error)}</p>}
            </div>
        );
    }

    if (paper.status === 'draft') {
        return (
            <p className="text-[13px] text-ink-muted">
                {paper.status === 'draft'
                    ? t("The group has not submitted the paper for review yet.")
                    : t("Changes requested; waiting for the group to submit a new version.")}
            </p>
        );
    }

    if (!viewingLatest) {
        return (
            <p className="text-[13px] text-ink-muted">{t("You are viewing an older version. Choose v{number} (latest) to review it.", { number: latest?.number })}</p>
        );
    }

    return (
        <div>
            <p className="mb-2 text-xs font-semibold text-ink-muted">{t("Review decision")}</p>
            <textarea
                rows={2}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={t("Note with the review decision (optional)")}
                aria-label={t("Review decision note")}
                className={cn(textareaClass, 'text-[13px]')}
            />
            <div className="mt-2 grid grid-cols-2 gap-2">
                <Button
                    variant="secondary"
                    onClick={() => void decide('changes_requested')}
                    loading={busy === 'changes_requested'}
                    disabled={busy !== null}
                >
                    {busy !== 'changes_requested' && <RotateCcw className="size-4" aria-hidden />}{t("Request changes")}</Button>
                <Button onClick={() => void decide('approved')} loading={busy === 'approved'} disabled={busy !== null}>
                    {busy !== 'approved' && <CheckCircle2 className="size-4" aria-hidden />}{t("Approve v{number}", { number: latest?.number })}</Button>
            </div>
            {error && <p className="mt-2 text-xs font-medium text-danger-ink">{t(error)}</p>}
        </div>
    );
}

function StudentStatus({ paper }: { paper: Paper }) {
    const { t } = useT();
    const lastDecision = [...paper.history]
        .reverse()
        .find((event) => event.type === 'changes_requested' || event.type === 'approved');

    const message: Record<Paper['status'], string> = {
        draft: t("Not submitted yet. Open the editor, compile, then click “Submit for review” in the Review tab."),
        submitted: t("Submitted; waiting for the lecturers’ review."),
        changes_requested: t("Changes requested. Revise in the editor, then submit a new version."),
        approved: t("Approved. A lecturer will download the final version to submit it."),
        completed: t("A lecturer confirmed the FINAL PDF was submitted to the conference."),
    };

    return (
        <div className="text-[13px]">
            <p
                className={cn(
                    'flex items-start gap-2',
                    paper.status === 'changes_requested' ? 'text-warn-ink' : 'text-ink-muted',
                    (paper.status === 'approved' || paper.status === 'completed') && 'text-brand',
                )}
            >
                {paper.status === 'changes_requested' ? (
                    <TriangleAlert className="mt-px size-4 shrink-0" aria-hidden />
                ) : paper.status === 'approved' || paper.status === 'completed' ? (
                    <CheckCircle2 className="mt-px size-4 shrink-0" aria-hidden />
                ) : (
                    <Send className="mt-px size-4 shrink-0" aria-hidden />
                )}
                {message[paper.status]}
            </p>
            {lastDecision?.note && (
                <blockquote className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere] rounded-lg border border-line bg-surface-muted px-3 py-2 text-ink">
                    “{lastDecision.note}” — {lastDecision.by.name}
                </blockquote>
            )}
        </div>
    );
}

const EVENT_LABEL: Record<PaperEventType, string> = {
    created: msg("Added to the conference"),
    submitted: msg("Submitted for review"),
    changes_requested: msg("Changes requested"),
    approved: msg("Approved"),
    completed: msg("Marked as submitted"),
    legacy_downloaded: msg("PDF downloaded (older history, not marked as submitted)"),
};

const EVENT_DOT: Record<PaperEventType, string> = {
    created: 'bg-ink-subtle',
    submitted: 'bg-accent',
    changes_requested: 'bg-warn',
    approved: 'bg-brand',
    completed: 'bg-brand',
    legacy_downloaded: 'bg-ink-subtle',
};

function HistoryList({ paper }: { paper: Paper }) {
    const { t } = useT();
    return (
        <ol className="relative px-5 py-4">
            {[...paper.history].reverse().map((event) => (
                <li key={event.id} className="relative border-l border-line pb-5 pl-5 last:pb-0">
                    <span
                        className={cn(
                            'absolute -left-[5px] top-1 size-2.5 rounded-full ring-4 ring-surface',
                            EVENT_DOT[event.type],
                        )}
                        aria-hidden
                    />
                    <p className="text-[13px] font-semibold text-ink">
                        {t(EVENT_LABEL[event.type])}
                        {event.versionNumber !== null && ` · v${event.versionNumber}`}
                    </p>
                    <p className="text-[11.5px] text-ink-subtle">
                        {event.by.name} · {formatDateTime(event.at)}
                    </p>
                    {event.note && (
                        <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere] rounded-lg bg-surface-muted px-3 py-2 text-[12.5px] text-ink-muted">
                            {event.note}
                        </p>
                    )}
                </li>
            ))}
        </ol>
    );
}
