'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
    CalendarClock,
    CheckCircle2,
    CircleX,
    Download,
    ExternalLink,
    GraduationCap,
    Loader2,
    RefreshCw,
    Send,
    TriangleAlert,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { cn } from '@/lib/cn';
import { formatRelativeTime } from '@/lib/format';
import { useAuthStore } from '@/stores/useAuthStore';
import { conferenceService } from '../services/conference.service';
import type {
    Conference,
    ConferenceRole,
    ConferenceSummary,
    Paper,
    PaperComment,
} from '../types/conference.type';
import { fillTemplate } from '../templates';
import {
    conferenceErrorMessage,
    daysLeftText,
    formatDeadline,
    hasErrorCode,
    latestVersion,
    saveBlob,
    submissionChecks,
} from '../utils/paper';
import { CommentList } from './CommentList';
import { textareaClass } from './Modal';
import { PaperStatusBadge } from './PaperStatusBadge';
import { ReviewProgress } from './ReviewProgress';
import { useT } from '@/lib/i18n';

interface PaperFeedbackPanelProps {
    projectId: string;
    projectName: string;
    /** The compiled PDF currently in the preview — this is what gets submitted. */
    pdfUrl: string | null;
    isCompiling: boolean;
    /** Reloads when the tab is opened so new advisor comments show up. */
    active: boolean;
}

/** Editor tab where a group submits its paper and works through the advisor's comments. */
export default function PaperFeedbackPanel({
    projectId,
    projectName,
    pdfUrl,
    isCompiling,
    active,
}: PaperFeedbackPanelProps) {
    const { t, locale } = useT();
    const { user } = useAuthStore();
    const [conference, setConference] = useState<Conference | null>(null);
    const [paper, setPaper] = useState<Paper | null>(null);
    const [role, setRole] = useState<ConferenceRole | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setRefreshing(true);
        try {
            const result = await conferenceService.getPaperByProject(projectId);
            setConference(result.conference);
            setPaper(result.paper);
            setRole(result.currentUserRole);
            setError(null);
        } catch (loadError) {
            setError(conferenceErrorMessage(loadError, t("Could not load the review.")));
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [projectId, t]);

    useEffect(() => {
        if (active) {
            void load();
        }
    }, [active, load]);

    const updateComment = (comment: PaperComment) =>
        setPaper((current) =>
            current && {
                ...current,
                comments: current.comments.map((item) => (item.id === comment.id ? comment : item)),
            }
        );

    const toggleResolved = async (comment: PaperComment) => {
        if (!paper) return;
        updateComment({ ...comment, resolved: !comment.resolved });
        try {
            updateComment(await conferenceService.setCommentResolved(paper.id, comment.id, !comment.resolved));
        } catch (toggleError) {
            updateComment(comment);
            setError(conferenceErrorMessage(toggleError));
        }
    };

    if (loading) {
        return (
            <div className="grid h-full place-items-center bg-surface" role="status">
                <Loader2 className="size-6 animate-spin text-brand" aria-hidden />
                <span className="sr-only">{t("Loading")}</span>
            </div>
        );
    }

    if (!paper || !conference) {
        return (
            <div className="scrollbar-slim h-full overflow-y-auto bg-surface">
                {error && <StatusMessage type="error" text={error} className="m-3" />}
                <AttachPaper projectId={projectId} projectName={projectName} onAttached={load} />
            </div>
        );
    }

    const latest = latestVersion(paper);
    const latestComments = latest ? paper.comments.filter((comment) => comment.versionId === latest.id) : [];
    const reviewHref = `/conferences/${conference.id}/papers/${paper.id}`;
    const deadline = formatDeadline(conference.deadline);
    const lastDecision = [...paper.history]
        .reverse()
        .find((event) => event.versionNumber === latest?.number && (event.type === 'changes_requested' || event.type === 'approved'));

    return (
        <div className="flex h-full flex-col bg-surface">
            <div className="shrink-0 border-b border-line p-4">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <Link
                            href={`/conferences/${conference.id}`}
                            title={conference.name}
                            className="flex items-start gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-ink-muted hover:text-brand"
                        >
                            <GraduationCap className="mt-px size-3.5 shrink-0" aria-hidden />
                            <span className="line-clamp-2 min-w-0">{conference.name}</span>
                        </Link>
                        <p className="mt-0.5 truncate text-sm font-bold text-ink">{paper.title}</p>
                        <p className={cn('mt-0.5 flex items-center gap-1 text-[12px]', deadline.overdue ? 'text-danger-ink' : 'text-ink-subtle')}>
                            <CalendarClock className="size-3.5" aria-hidden />
                            {t(deadline.label)}
                            {daysLeftText(deadline, t) && ` · ${daysLeftText(deadline, t)}`}
                        </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                        <PaperStatusBadge status={paper.status} />
                        <button
                            type="button"
                            onClick={() => void load()}
                            aria-label={t("Reload")}
                            title={t("Reload")}
                            className="grid size-7 cursor-pointer place-items-center rounded-md text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                        >
                            <RefreshCw className={cn('size-3.5', refreshing && 'animate-spin')} aria-hidden />
                        </button>
                    </div>
                </div>

                {lastDecision && (
                    <div
                        className={cn(
                            'mt-3 rounded-lg border px-3 py-2 text-[12.5px]',
                            lastDecision.type === 'approved'
                                ? 'border-brand-line bg-brand-soft text-brand-soft-ink'
                                : 'border-warn-line bg-warn-soft text-warn-ink'
                        )}
                    >
                        <p className="flex items-center gap-1.5 font-semibold">
                            {lastDecision.type === 'approved' ? (
                                <CheckCircle2 className="size-3.5" aria-hidden />
                            ) : (
                                <TriangleAlert className="size-3.5" aria-hidden />
                            )}
                            {lastDecision.type === 'approved'
                                ? t("Your lecturers approved v{versionNumber}", { versionNumber: lastDecision.versionNumber })
                                : t("Your lecturers requested changes to v{versionNumber}", { versionNumber: lastDecision.versionNumber })}
                            <span className="font-normal opacity-75">· {formatRelativeTime(lastDecision.at, locale)}</span>
                        </p>
                        {lastDecision.note && (
                            <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{lastDecision.note}</p>
                        )}
                    </div>
                )}

                {role === 'student' && paper.status === 'completed' && (
                    <p className="mt-3 flex items-center gap-1.5 text-[12.5px] font-medium text-brand">
                        <CheckCircle2 className="size-3.5" aria-hidden />{t("A lecturer confirmed the FINAL version was submitted. A new PDF would need to be approved again.")}</p>
                )}

                {role === 'student' && (
                    <SubmitVersion
                        conference={conference}
                        paper={paper}
                        pdfUrl={pdfUrl}
                        isCompiling={isCompiling}
                        onSubmitted={setPaper}
                    />
                )}
            </div>

            {error && <StatusMessage type="error" text={error} className="m-3" />}
            <ReviewProgress conference={conference} paper={paper} />

            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-4 py-2">
                <p className="text-[12.5px] font-semibold text-ink">{latest ? t("Comments on v{number}", { number: latest.number }) : t("Comments")}
                </p>
                {latest && (
                    <Link
                        href={reviewHref}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-brand hover:underline"
                    >{t("View on the PDF")}{" "}<ExternalLink className="size-3" aria-hidden />
                    </Link>
                )}
            </div>

            <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto">
                <CommentList
                    paperId={paper.id}
                    comments={latestComments}
                    activeCommentId={null}
                    onSelect={(commentId) => window.open(`${reviewHref}?comment=${commentId}`, '_blank')}
                    onToggleResolved={(comment) => void toggleResolved(comment)}
                    onDelete={comment => void (async () => {
                        try {
                            await conferenceService.deleteComment(paper.id,comment.id);
                            setPaper(current => current && {...current,comments:current.comments.filter(item=>item.id!==comment.id)});
                        } catch (failure) {
                            // Somebody replied after this panel loaded: show the reply along with the reason.
                            if (hasErrorCode(failure, 'COMMENT_HAS_REPLIES')) await load();
                            setError(conferenceErrorMessage(failure,t("Could not delete the comment.")));
                        }
                    })()}
                    onReply={role === 'student' ? async (comment, text) => {
                        const reply = await conferenceService.addComment(paper.id, {
                            versionId: comment.versionId, parentId: comment.parentId ?? comment.id,
                            page: comment.page, x: comment.x, y: comment.y, text, images: [],
                        });
                        setPaper(current => current && { ...current, comments: [...current.comments, reply] });
                    } : undefined}
                    currentUserId={user?.id ?? null}
                    emptyText={
                        latest
                            ? t("No comments on this version yet.")
                            : t("Compile the paper, then click “Submit for review” to get comments.")
                    }
                />
            </div>
        </div>
    );
}

function SubmitVersion({
    conference,
    paper,
    pdfUrl,
    isCompiling,
    onSubmitted,
}: {
    conference: Conference;
    paper: Paper;
    pdfUrl: string | null;
    isCompiling: boolean;
    onSubmitted: (paper: Paper) => void;
}) {
    const { t } = useT();
    const [note, setNote] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [pageCount, setPageCount] = useState<number | null>(null);
    const latest = latestVersion(paper);
    const nextNumber = paper.versions.length + 1;

    // Counted in the browser with pdf.js, loaded lazily because it needs the DOM.
    useEffect(() => {
        setPageCount(null);
        if (!pdfUrl) return;

        let active = true;
        void (async () => {
            try {
                const [{ countPdfPages }, pdf] = await Promise.all([
                    import('../utils/pdfjs'),
                    fetch(pdfUrl).then((response) => response.blob()),
                ]);
                const pages = await countPdfPages(pdf);
                if (active) setPageCount(pages);
            } catch {
                // Unreadable PDF: leave the count unknown; the server still checks.
            }
        })();

        return () => {
            active = false;
        };
    }, [pdfUrl]);

    const checks = submissionChecks(conference, pdfUrl ? pageCount : undefined, Date.now(), t);
    const blocked = checks.some((check) => !check.ok);

    const submit = async () => {
        if (!pdfUrl || blocked) return;
        if (paper.status === 'approved' &&
            !window.confirm(t("The paper is approved. Submitting a new version cancels the approval and the lecturers must review it again. Continue?"))) {
            return;
        }

        setSubmitting(true);
        setResult(null);
        try {
            const pdf = await fetch(pdfUrl).then((response) => response.blob());
            const updated = await conferenceService.submitVersion(
                paper.id,
                pdf,
                `${paper.title}-v${nextNumber}.pdf`,
                note,
                pageCount
            );
            onSubmitted(updated);
            setNote('');
            setResult({ type: 'success', text: t("Submitted v{nextNumber} for review.", { nextNumber }) });
        } catch (submitError) {
            setResult({ type: 'error', text: conferenceErrorMessage(submitError, t("Could not submit the paper.")) });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="mt-3">
            <textarea
                rows={2}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={latest ? t("Note for your lecturers: what changed…") : t("Message for your lecturers (optional)")}
                aria-label={t("Submission note")}
                className={cn(textareaClass, 'text-[13px]')}
            />
            <ul className="mt-2 space-y-1">
                {checks.map((check) => (
                    <li
                        key={check.id}
                        className={cn(
                            'flex items-center gap-1.5 text-[12px]',
                            check.ok ? 'text-ink-muted' : 'font-medium text-danger-ink'
                        )}
                    >
                        {check.ok ? (
                            <CheckCircle2 className="size-3.5 text-brand" aria-hidden />
                        ) : (
                            <CircleX className="size-3.5" aria-hidden />
                        )}
                        {check.label}
                    </li>
                ))}
            </ul>
            <Button
                fullWidth
                className="mt-2"
                onClick={() => void submit()}
                loading={submitting}
                disabled={!pdfUrl || isCompiling || blocked}
            >
                {!submitting && <Send className="size-4" aria-hidden />}{t("Submit for review (v{nextNumber})", { nextNumber })}</Button>
            <p className="mt-1.5 text-[11.5px] text-ink-subtle">
                {!pdfUrl
                    ? t("No PDF yet. Compile before submitting.")
                    : blocked
                      ? t("The conference requirements are not met. Revise the paper or ask your lecturers to adjust them.")
                      : t("The PDF shown is the one submitted. Remember to compile again after editing.")}
            </p>
            {result && <StatusMessage type={result.type} text={result.text} className="mt-2" />}
        </div>
    );
}

function AttachPaper({
    projectId,
    projectName,
    onAttached,
}: {
    projectId: string;
    projectName: string;
    onAttached: () => void;
}) {
    const { t, rich } = useT();
    const [conferences, setConferences] = useState<ConferenceSummary[] | null>(null);
    const [conferenceId, setConferenceId] = useState('');
    const [title, setTitle] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        conferenceService
            .list()
            .then((response) => {
                const joinable = response.conferences.filter((item) => item.currentUserRole === 'student');
                setConferences(joinable);
                setConferenceId((current) => current || joinable[0]?.id || '');
            })
            .catch((loadError) => {
                setConferences([]);
                setError(conferenceErrorMessage(loadError, t("Could not load the conferences.")));
            });
    }, [t]);

    const selected = conferences?.find((item) => item.id === conferenceId);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (selected && selected.paperCount > 0) {
            setError(t("Each group can have only one paper in a conference. Open the existing paper to edit it or submit a new version."));
            return;
        }
        setSubmitting(true);
        setError(null);
        try {
            await conferenceService.createPaper(conferenceId, { projectId, title: title || projectName });
            onAttached();
        } catch (attachError) {
            setError(conferenceErrorMessage(attachError, t("Could not attach the paper.")));
            setSubmitting(false);
        }
    };

    return (
        <div className="p-5">
            <span className="grid size-12 place-items-center rounded-xl border border-line bg-canvas-accent text-brand">
                <GraduationCap className="size-5" aria-hidden />
            </span>
            <p className="mt-3 text-sm font-semibold text-ink">{t("This project is not attached to a conference")}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">{t("Attach it to a conference to submit it for review and get comments right on the PDF.")}</p>

            {conferences === null ? (
                <Loader2 className="mt-5 size-5 animate-spin text-brand" aria-hidden />
            ) : conferences.length === 0 ? (
                <p className="mt-5 rounded-lg border border-line bg-surface-muted px-3 py-2.5 text-[13px] text-ink-muted">
                    {rich("An administrator has not added you to any conference yet. Ask them to create one on the <link>Conferences</link> page and add your email.", {
                        link: (chunk) => <Link href="/conferences" className="font-semibold text-brand hover:underline">{chunk}</Link>,
                    })}</p>
            ) : (
                <form onSubmit={submit} className="mt-5 flex flex-col gap-3">
                    {selected?.templateContent && (
                        <button
                            type="button"
                            onClick={() =>
                                saveBlob(
                                    new Blob([fillTemplate(selected.templateContent, title || projectName)], {
                                        type: 'text/x-tex',
                                    }),
                                    'main.tex'
                                )
                            }
                            className="inline-flex w-fit cursor-pointer items-center gap-1.5 text-[12.5px] font-medium text-brand hover:underline"
                        >
                            <Download className="size-3.5" aria-hidden />{t("Download the {templateName} template to copy into main.tex", { templateName: selected.templateName })}</button>
                    )}
                    <div className="flex flex-col gap-1.5">
                        <span className="text-sm font-semibold text-ink-muted" aria-hidden>{t("Conference")}</span>
                        <Select
                            value={conferenceId}
                            onChange={setConferenceId}
                            options={conferences.map((item) => ({ value: item.id, label: item.name }))}
                            label={t("Conference")}
                        />
                    </div>
                    <Input
                        label={t("Paper title")}
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        placeholder={projectName}
                        className="h-10"
                    />
                    <p className="text-xs text-ink-muted">{t("The paper belongs to your group in the conference. Each conference uses its own project; to submit to another conference, make a copy and bring over what you need.")}</p>
                    {selected && selected.paperCount > 0 && (
                        <p className="text-xs text-ink-muted">{t("Each group can have only one paper in a conference. Open the existing paper to edit it or submit a new version.")}{' '}
                            <Link href={`/conferences/${selected.id}`} className="font-semibold text-brand hover:underline">{t("Open conference")}</Link>
                        </p>
                    )}
                    {error && <p className="text-xs font-medium text-danger-ink">{t(error)}</p>}
                    <Button type="submit" loading={submitting} disabled={!conferenceId || Boolean(selected && selected.paperCount > 0)}>{t("Attach to conference")}</Button>
                </form>
            )}
        </div>
    );
}
