import type { Conference, Paper, PaperComment, PaperStatus } from '../types/conference.type';

export const PAPER_STATUS_META: Record<PaperStatus, { label: string; className: string }> = {
    draft: { label: 'Nháp', className: 'bg-surface-muted text-ink-muted' },
    submitted: { label: 'Chờ thầy duyệt', className: 'bg-accent-soft text-accent-soft-ink' },
    changes_requested: { label: 'Cần sửa', className: 'bg-warn-soft text-warn-ink' },
    approved: { label: 'Đã duyệt', className: 'bg-brand-soft text-brand-soft-ink' },
    completed: { label: 'Hoàn tất', className: 'bg-brand text-brand-ink' },
};

export const conferenceErrorMessage = (error: unknown, fallback = 'Không thực hiện được thao tác.') =>
    error instanceof Error
        ? error.message
        : typeof error === 'object' && error !== null && 'message' in error
          ? String((error as { message: unknown }).message)
          : fallback;

export const deleteConferenceConfirmation = (name: string) => ({
    title: 'Xoá hội nghị?',
    subject: name,
    description: 'Toàn bộ bài và góp ý của hội nghị này cũng sẽ bị xoá. Thao tác này không hoàn tác được.',
    confirmLabel: 'Xoá hội nghị',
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
    new Date(value).toLocaleString('vi-VN', {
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
    now = Date.now()
) => {
    const deadline = formatDeadline(conference.deadline, now);
    return [
        {
            id: 'deadline',
            ok: !deadline.overdue,
            label: conference.deadline
                ? deadline.overdue
                    ? `Đã quá deadline ${deadline.label}`
                    : `Deadline ${deadline.label} (còn ${deadline.daysLeft} ngày)`
                : 'Không có deadline',
        },
        {
            id: 'pages',
            ok: !conference.maxPages || pageCount == null || pageCount <= conference.maxPages,
            label: conference.maxPages
                ? pageCount === undefined
                    ? `Tối đa ${conference.maxPages} trang`
                    : pageCount === null
                      ? `Tối đa ${conference.maxPages} trang (đang đếm…)`
                      : `${pageCount}/${conference.maxPages} trang`
                : pageCount == null
                  ? 'Không giới hạn số trang'
                  : `${pageCount} trang, không giới hạn`,
        },
    ];
};

export const formatDeadline = (deadline: string | null, now = Date.now()) => {
    if (!deadline) {
        return { label: 'Chưa có deadline', overdue: false, daysLeft: null as number | null };
    }

    const end = new Date(`${deadline}T23:59:59`);
    const daysLeft = Math.ceil((end.getTime() - now) / 86_400_000);
    return {
        label: end.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }),
        overdue: now > end.getTime(),
        daysLeft,
    };
};
