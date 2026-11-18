'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
    CheckCircle2,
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
    const { administration } = useConferenceWorkspace();
    const searchParams = useSearchParams();
    const { user } = useAuthStore();
    const review = usePaperReview(paperId);
    const [activeCommentId, setActiveCommentId] = useState<string | null>(searchParams.get('comment'));
    const [sideTab, setSideTab] = useState<SideTab>('comments');
    const [draft, setDraft] = useState<(CommentDraft & { versionId: string }) | null>(null);
    const [commentSaving, setCommentSaving] = useState(false);

    const { conference, paper, role, versionId } = review;
    const currentDraft = draft?.versionId === versionId ? draft : null;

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
                    <span className="sr-only">Đang tải bài</span>
                </div>
            </ConferencePage>
        );
    }

    if (!conference || !paper || !role) {
        return (
            <ConferencePage back={BACK_TO_CONFERENCES}>
                <ConferenceContent className="py-16">
                    <StatusMessage type="error" text={review.error ?? 'Không tìm thấy bài.'} />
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
                administration ? 'h-[calc(100dvh-8rem)] min-h-[32rem]' : 'h-dvh',
            )}
        >
            <ConferenceHeader back={{ href: `/conferences/${conference.id}`, label: 'Quay lại hội nghị' }} />

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-5 py-3 sm:px-8">
                <div className="min-w-0">
                    <h1 className="truncate text-base font-bold text-ink">{paper.title}</h1>
                    <p className="truncate text-[12.5px] text-ink-muted">
                        {conference.name} · {paper.groupName} · {paper.memberEmails.join(', ')}
                    </p>
                </div>
                <PaperStatusBadge status={paper.status} />

                <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center gap-2">
                    {paper.versions.length > 0 && (
                        <label className="flex min-w-0 max-w-full items-center gap-2 text-[13px] text-ink-muted">
                            <span className="shrink-0 whitespace-nowrap">Phiên bản</span>
                            <select
                                value={versionId ?? ''}
                                disabled={commentSaving}
                                onChange={(event) => {
                                    review.setVersionId(event.target.value);
                                    setActiveCommentId(null);
                                    setDraft(null);
                                }}
                                className="h-9 min-w-0 max-w-full rounded-lg border border-line-strong bg-surface px-2 text-[13px] font-medium text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-line"
                            >
                                {[...paper.versions].reverse().map((version) => (
                                    <option key={version.id} value={version.id}>
                                        v{version.number}
                                        {version.id === latest?.id ? ' (mới nhất)' : ''}
                                        {version.id === paper.approvedVersionId ? ' ✓ đã duyệt' : ''}
                                        {version.pageCount ? ` · ${version.pageCount} trang` : ''} —{' '}
                                        {formatDateTime(version.submittedAt)}
                                    </option>
                                ))}
                            </select>
                        </label>
                    )}
                    {role === 'student' && (
                        <Link
                            href={`/editor/${paper.projectId}`}
                            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:border-brand hover:bg-canvas-accent"
                        >
                            <PencilLine className="size-4" aria-hidden />
                            Mở editor để sửa
                        </Link>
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
                            canComment={canDiscuss && !commentSaving}
                            draft={currentDraft}
                            onDraft={(selection) => {
                                if (!versionId) return;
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
                            <MessageSquareText className="size-4" aria-hidden /> Góp ý
                        </SideTabButton>
                        <SideTabButton active={sideTab === 'history'} onClick={() => setSideTab('history')}>
                            <History className="size-4" aria-hidden /> Lịch sử
                        </SideTabButton>
                        <a href="#review-pdf" className="ml-auto self-center rounded px-2 py-1 text-xs font-semibold text-brand lg:hidden">Xem PDF</a>
                    </div>

                    {review.error && <StatusMessage type="error" text={review.error} className="m-3" />}

                    <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto">
                        {sideTab === 'comments' ? (
                            <>
                                {currentDraft && (
                                    <div className="p-3">
                                        <CommentComposer
                                            quote={currentDraft.selection?.quote}
                                            page={currentDraft.page}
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
                                {(!currentDraft || versionComments.length > 0) && <CommentList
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
                                            ? 'Nhóm chưa gửi bản nào để duyệt.'
                                            : isAdvisor
                                              ? 'Bôi đen đoạn trên PDF rồi chọn Thêm nhận xét. Có thể ghim theo vị trí khi góp ý hình hoặc bảng.'
                                              : 'Thầy/cô chưa góp ý cho phiên bản này.'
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
            setError(conferenceErrorMessage(downloadError, 'Không tải được bản final.'));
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
            setError(conferenceErrorMessage(failure, 'Chưa xác nhận được đã nộp.'));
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
                        ? `Đã nộp · PDF FINAL v${approved.number}`
                        : `Tất cả giảng viên đã duyệt v${approved.number}`}
                </p>
                {!completed && (
                    <p className="mt-1 text-xs text-ink-muted">
                        Tải PDF để tự nộp trên website hội nghị. Sau khi nộp xong, bấm Đã nộp trong AIO.
                    </p>
                )}
                <Button
                    fullWidth
                    variant={completed ? 'secondary' : 'primary'}
                    className="mt-3"
                    onClick={() => void download()}
                    loading={busy === 'download'}
                >
                    {busy !== 'download' && <Download className="size-4" aria-hidden />}
                    {completed ? 'Tải lại PDF final' : 'Tải PDF final'}
                </Button>
                {!completed && (
                    <Button
                        fullWidth
                        variant="secondary"
                        className="mt-2"
                        loading={busy === 'submitted'}
                        disabled={busy !== null || !viewingLatest}
                        onClick={() => void markSubmitted()}
                    >
                        Đã nộp PDF v{approved.number}
                    </Button>
                )}
                {error && <p className="mt-2 text-xs font-medium text-danger-ink">{error}</p>}
            </div>
        );
    }

    if (paper.status === 'draft') {
        return (
            <p className="text-[13px] text-ink-muted">
                {paper.status === 'draft'
                    ? 'Nhóm chưa gửi bài để duyệt.'
                    : 'Đã yêu cầu sửa — đang chờ nhóm gửi phiên bản mới.'}
            </p>
        );
    }

    if (!viewingLatest) {
        return (
            <p className="text-[13px] text-ink-muted">
                Bạn đang xem phiên bản cũ. Chọn v{latest?.number} (mới nhất) để duyệt.
            </p>
        );
    }

    return (
        <div>
            <textarea
                rows={2}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Nhận xét chung cho nhóm (không bắt buộc)"
                aria-label="Nhận xét chung"
                className={cn(textareaClass, 'text-[13px]')}
            />
            <div className="mt-2 grid grid-cols-2 gap-2">
                <Button
                    variant="secondary"
                    onClick={() => void decide('changes_requested')}
                    loading={busy === 'changes_requested'}
                    disabled={busy !== null}
                >
                    {busy !== 'changes_requested' && <RotateCcw className="size-4" aria-hidden />}
                    Yêu cầu sửa
                </Button>
                <Button onClick={() => void decide('approved')} loading={busy === 'approved'} disabled={busy !== null}>
                    {busy !== 'approved' && <CheckCircle2 className="size-4" aria-hidden />}
                    Duyệt v{latest?.number}
                </Button>
            </div>
            {error && <p className="mt-2 text-xs font-medium text-danger-ink">{error}</p>}
        </div>
    );
}

function StudentStatus({ paper }: { paper: Paper }) {
    const lastDecision = [...paper.history]
        .reverse()
        .find((event) => event.type === 'changes_requested' || event.type === 'approved');

    const message: Record<Paper['status'], string> = {
        draft: 'Chưa gửi bài. Mở editor, Compile rồi bấm “Gửi thầy duyệt” ở tab Duyệt bài.',
        submitted: 'Đã gửi — đang chờ thầy/cô duyệt.',
        changes_requested: 'Thầy/cô yêu cầu sửa. Sửa trong editor rồi gửi lại phiên bản mới.',
        approved: 'Thầy/cô đã duyệt bài. Thầy/cô sẽ tải bản final để nộp.',
        completed: 'Giảng viên đã xác nhận nộp PDF FINAL lên hội nghị bên ngoài.',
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
    created: 'Gắn bài vào hội nghị',
    submitted: 'Gửi duyệt',
    changes_requested: 'Yêu cầu sửa',
    approved: 'Duyệt bài',
    completed: 'Giảng viên xác nhận đã nộp',
    legacy_downloaded: 'Tải PDF (lịch sử cũ, chưa xác nhận đã nộp)',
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
                        {EVENT_LABEL[event.type]}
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
