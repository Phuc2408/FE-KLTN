import type { Conference, Paper, PaperComment, PaperStatus } from '../types/conference.type';
import { msg, translate, type MessageValues } from '@/lib/i18n';

/** A component's t(); these helpers default to English, as their tests read them. */
type Translate = (text: string, values?: MessageValues) => string;
const english: Translate = (text, values) => translate('en', text, values);

export const PAPER_STATUS_META: Record<PaperStatus, { label: string; className: string }> = {
    draft: { label: msg("Draft"), className: 'bg-surface-muted text-ink-muted' },
    submitted: { label: msg("Awaiting review"), className: 'bg-accent-soft text-accent-soft-ink' },
    changes_requested: { label: msg("Changes requested"), className: 'bg-warn-soft text-warn-ink' },
    approved: { label: msg("Approved"), className: 'bg-brand-soft text-brand-soft-ink' },
    completed: { label: msg("Submitted"), className: 'bg-brand text-brand-ink' },
};

export const conferenceErrorMessage = (error: unknown, fallback = msg("The action could not be completed.")) =>
    error instanceof Error
        ? error.message
        : typeof error === 'object' && error !== null && 'message' in error
          ? String((error as { message: unknown }).message)
          : fallback;

export const deleteConferenceConfirmation = (name: string) => ({
    title: msg("Delete conference?"),
    subject: name,
    description: msg("All papers and comments in this conference will be deleted too. This cannot be undone."),
    confirmLabel: msg("Delete conference"),
});

/** Reading order — page, then top to bottom — which also numbers the pins. */
export const orderComments = (comments: PaperComment[]) =>
    [...comments].sort((first, second) => first.page - second.page || first.y - second.y);

export const latestVersion =(paper: Paper) => paper.versions[paper.versions.length - 1] ?? null;

export const approvedVersion = (paper: Paper) =>
    paper.versions.find((version) => version.id === paper.approvedVersionId) ?? null;

export const openCommentCount = (paper: Paper) => {
    const latest = latestVersion(paper);
    return latest
        ? paper.comments.filter((comment) => comment.versionId === latest.id && !comment.resolved).length
        : 0;
};

/** File name for the approved PDF, e.g. "RIVF-2026_Nhom-A_v3.pdf". */
export const finalFileName = (conferenceName: string, paper: Paper, versionNumber: number) =>
    `${[conferenceName, paper.groupName]
        .map((part) => part.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd'))
        .map((part) => part.trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, ''))
        .join('_')}_v${versionNumber}.pdf`;

export const saveBlob = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const formatDateTime = (value: string) =>
    new Date(value).toLocaleString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });

/**
 * Constraint checks shown before submitting, mirroring what the store enforces.
 * `pageCount` is undefined while there is no PDF and null while it is counted.
 */
export const submissionChecks = (
    conference: Pick<Conference, 'deadline' | 'maxPages'>,
    pageCount: number | null | undefined,
    now = Date.now(),
    t: Translate = english,
) => {
    const deadline = formatDeadline(conference.deadline, now);
    return [
        {
            id: 'deadline',
            ok: !deadline.overdue,
            label: conference.deadline
                ? deadline.overdue
                    ? t("The deadline {date} has passed", { date: deadline.label })
                    : deadline.daysLeft === 1
                      ? t("Deadline {date} (1 day left)", { date: deadline.label })
                      : t("Deadline {date} ({days} days left)", { date: deadline.label, days: deadline.daysLeft })
                : t("No deadline"),
        },
        {
            id: 'pages',
            ok: !conference.maxPages || pageCount == null || pageCount <= conference.maxPages,
            label: conference.maxPages
                ? pageCount === undefined
                    ? t("At most {max} pages", { max: conference.maxPages })
                    : pageCount === null
                      ? t("At most {max} pages (counting…)", { max: conference.maxPages })
                      : t("{count}/{max} pages", { count: pageCount, max: conference.maxPages })
                : pageCount == null
                  ? t("No page limit")
                  : t("{count} pages, no limit", { count: pageCount }),
        },
    ];
};

export const formatDeadline = (deadline: string | null, now = Date.now()) => {
    if (!deadline) {
        return { label: msg("No deadline"), overdue: false, daysLeft: null as number | null };
    }

    const end = new Date(`${deadline}T23:59:59`);
    const daysLeft = Math.ceil((end.getTime() - now) / 86_400_000);
    return {
        label: end.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }),
        overdue: now > end.getTime(),
        daysLeft,
    };
};

/** "Deadline: 09/12/2026 · 20 days left", that it passed, or that there is none. */
export const deadlineSummary = (deadline: ReturnType<typeof formatDeadline>, t: Translate = english) => {
    if (deadline.daysLeft === null) return t(deadline.label);
    if (deadline.overdue) return t("Deadline: {date} · passed", { date: deadline.label });
    return deadline.daysLeft === 1
        ? t("Deadline: {date} · 1 day left", { date: deadline.label })
        : t("Deadline: {date} · {days} days left", { date: deadline.label, days: deadline.daysLeft });
};

/** "20 days left", or nothing once the deadline passed or when there is none. */
export const daysLeftText = (deadline: ReturnType<typeof formatDeadline>, t: Translate = english) =>
    deadline.daysLeft === null || deadline.overdue ? '' : deadline.daysLeft === 1 ? t("1 day left") : t("{days} days left", { days: deadline.daysLeft });
