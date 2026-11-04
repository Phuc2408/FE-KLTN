'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    CalendarClock,
    Check,
    Copy,
    Download,
    ExternalLink,
    FileCode2,
    FilePlus2,
    Link2,
    Loader2,
    MessageSquareText,
    PencilLine,
    RefreshCw,
    Ruler,
    Settings2,
    Trash2,
    UserRound,
    UserRoundPlus,
    Users,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Input';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { cn } from '@/lib/cn';
import { formatRelativeTime } from '@/lib/format';
import { projectService } from '@/features/projects/services/project.service';
import type { IProject } from '@/features/projects/types/project.type';
import { useAuthStore } from '@/stores/useAuthStore';
import { conferenceService } from '../services/conference.service';
import { fillTemplate } from '../templates';
import type { Conference, ConferenceRole, Paper, PaperStatus } from '../types/conference.type';
import {
    approvedVersion,
    conferenceErrorMessage,
    deleteConferenceConfirmation,
    finalFileName,
    formatDeadline,
    latestVersion,
    openCommentCount,
    PAPER_STATUS_META,
    saveBlob,
} from '../utils/paper';
import { createProjectFromTemplate } from '../utils/project';
import { BACK_TO_CONFERENCES, ConferenceHeader } from './ConferenceHeader';
import { ConferenceSettingsDialog } from './ConferenceSettingsDialog';
import { Modal, parseEmails } from './Modal';
import { PaperStatusBadge } from './PaperStatusBadge';

type StatusFilter = 'all' | PaperStatus;

export default function ConferenceDetailPage({ conferenceId }: { conferenceId: string }) {
    const router = useRouter();
    const [conference, setConference] = useState<Conference | null>(null);
    const [papers, setPapers] = useState<Paper[]>([]);
    const [role, setRole] = useState<ConferenceRole | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [filter, setFilter] = useState<StatusFilter>('all');
    const [isAddingPaper, setIsAddingPaper] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [downloadingId, setDownloadingId] = useState<string | null>(null);
    const { confirm, confirmDialog } = useConfirmDialog();

    const load = useCallback(async () => {
        try {
            const detail = await conferenceService.get(conferenceId);
            setConference(detail.conference);
            setPapers(detail.papers);
            setRole(detail.currentUserRole);
            setError(null);
        } catch (loadError) {
            setError(conferenceErrorMessage(loadError, 'Không tải được hội nghị.'));
        } finally {
            setLoading(false);
        }
    }, [conferenceId]);

    useEffect(() => {
        void load();
    }, [load]);

    const visiblePapers = useMemo(
        () => (filter === 'all' ? papers : papers.filter((paper) => paper.status === filter)),
        [filter, papers]
    );
    const attachedProjectIds = useMemo(() => papers.map((paper) => paper.projectId), [papers]);

    const downloadFinal = async (paper: Paper) => {
        const version = approvedVersion(paper);
        if (!conference || !version) return;

        setDownloadingId(paper.id);
        try {
            const blob = await conferenceService.getVersionPdf(paper.id, version.id);
            saveBlob(blob, finalFileName(conference.name, paper, version.number));
            if (paper.status === 'approved') {
                const completed = await conferenceService.completePaper(paper.id);
                setPapers((current) => current.map((item) => (item.id === completed.id ? completed : item)));
            }
        } catch (downloadError) {
            setError(conferenceErrorMessage(downloadError, 'Không tải được bản final.'));
        } finally {
            setDownloadingId(null);
        }
    };

    const deleteConference = async () => {
        if (!conference || !(await confirm(deleteConferenceConfirmation(conference.name)))) return;

        try {
            await conferenceService.remove(conference.id);
            router.push('/conferences');
        } catch (deleteError) {
            setError(conferenceErrorMessage(deleteError));
        }
    };

    if (loading) {
        return (
            <div className="min-h-dvh bg-canvas">
                <ConferenceHeader back={BACK_TO_CONFERENCES} />
                <div className="grid place-items-center py-32" role="status">
                    <Loader2 className="size-7 animate-spin text-brand" aria-hidden />
                    <span className="sr-only">Đang tải hội nghị</span>
                </div>
            </div>
        );
    }

    if (!conference || !role) {
        return (
            <div className="min-h-dvh bg-canvas">
                <ConferenceHeader back={BACK_TO_CONFERENCES} />
                <main className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
                    <StatusMessage type="error" text={error ?? 'Không tìm thấy hội nghị.'} />
                    <Link href="/conferences" className="mt-4 inline-block text-sm font-semibold text-brand">
                        ← Về danh sách hội nghị
                    </Link>
                </main>
            </div>
        );
    }

    const isAdvisor = role === 'advisor';
    const deadline = formatDeadline(conference.deadline);
    const counts = papers.reduce<Record<PaperStatus, number>>(
        (result, paper) => ({ ...result, [paper.status]: result[paper.status] + 1 }),
        { draft: 0, submitted: 0, changes_requested: 0, approved: 0, completed: 0 }
    );

    return (
        <div className="min-h-dvh bg-canvas">
            <ConferenceHeader title={conference.name} back={BACK_TO_CONFERENCES} />

            <main id="main-content" className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                        <h1 className="font-display text-[26px] font-bold tracking-tight text-ink">{conference.name}</h1>
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-muted">
                            <span className={cn('inline-flex items-center gap-1.5', deadline.overdue && 'text-danger-ink')}>
                                <CalendarClock className="size-4" aria-hidden />
                                Deadline: {deadline.label}
                                {deadline.daysLeft !== null &&
                                    (deadline.overdue ? ' · đã qua' : ` · còn ${deadline.daysLeft} ngày`)}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <UserRound className="size-4" aria-hidden />
                                Hướng dẫn: {conference.advisor.name}
                            </span>
                            {conference.website && (
                                <a
                                    href={conference.website}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
                                >
                                    Website <ExternalLink className="size-3.5" aria-hidden />
                                </a>
                            )}
                        </div>
                        {conference.description && (
                            <p className="mt-2 max-w-3xl whitespace-pre-wrap text-sm text-ink-muted [overflow-wrap:anywhere]">
                                {conference.description}
                            </p>
                        )}
                    </div>

                    <div className="flex gap-2">
                        {isAdvisor ? (
                            <>
                                <Button variant="secondary" onClick={() => setIsEditing(true)}>
                                    <Settings2 className="size-4" aria-hidden />
                                    Cài đặt
                                </Button>
                                <Button
                                    variant="ghost"
                                    onClick={() => void deleteConference()}
                                    aria-label="Xoá hội nghị"
                                    title="Xoá hội nghị"
                                >
                                    <Trash2 className="size-4" aria-hidden />
                                </Button>
                            </>
                        ) : (
                            <Button onClick={() => setIsAddingPaper(true)}>
                                <FilePlus2 className="size-4" aria-hidden />
                                Thêm bài của nhóm
                            </Button>
                        )}
                    </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 text-[12.5px]">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3 py-1 text-ink">
                        <FileCode2 className="size-3.5 text-brand" aria-hidden />
                        Template: <strong>{conference.templateName}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3 py-1 text-ink">
                        <Ruler className="size-3.5 text-brand" aria-hidden />
                        {conference.maxPages ? `Tối đa ${conference.maxPages} trang` : 'Không giới hạn số trang'}
                    </span>
                    {conference.templateContent && (
                        <button
                            type="button"
                            onClick={() =>
                                saveBlob(
                                    new Blob([fillTemplate(conference.templateContent, conference.name)], {
                                        type: 'text/x-tex',
                                    }),
                                    'main.tex'
                                )
                            }
                            className="inline-flex cursor-pointer items-center gap-1 font-medium text-brand hover:underline"
                        >
                            <Download className="size-3.5" aria-hidden />
                            Tải template .tex
                        </button>
                    )}
                </div>

                <StatusMessage type={error ? 'error' : null} text={error ?? undefined} className="mt-6" />

                <div className={cn('mt-6 grid grid-cols-[minmax(0,1fr)] gap-6', isAdvisor && 'xl:grid-cols-[minmax(0,1fr)_300px]')}>
                    <section className="min-w-0 rounded-xl border border-line-strong bg-surface shadow-card">
                        <div className="flex flex-wrap items-center gap-1 border-b border-line px-4 py-3">
                            {(['all', 'submitted', 'changes_requested', 'approved', 'completed', 'draft'] as const).map((value) => (
                                <button
                                    key={value}
                                    type="button"
                                    onClick={() => setFilter(value)}
                                    className={cn(
                                        'cursor-pointer rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors',
                                        filter === value
                                            ? 'bg-brand-soft text-brand-soft-ink'
                                            : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                                    )}
                                >
                                    {value === 'all'
                                        ? `Tất cả (${papers.length})`
                                        : `${PAPER_STATUS_META[value].label} (${counts[value]})`}
                                </button>
                            ))}
                        </div>

                        {visiblePapers.length === 0 ? (
                            <p className="px-6 py-14 text-center text-[13px] text-ink-muted">
                                {papers.length === 0
                                    ? isAdvisor
                                        ? 'Chưa có nhóm nào gắn bài. Mời sinh viên bằng email hoặc gửi link mời ở khung bên phải.'
                                        : 'Nhóm bạn chưa có bài nào. Bấm “Thêm bài của nhóm” để tạo project từ template của hội nghị.'
                                    : 'Không có bài nào ở trạng thái này.'}
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-[13px] lg:min-w-[720px]">
                                    <thead className="border-b border-line text-[11.5px] uppercase tracking-wide text-ink-subtle">
                                        <tr>
                                            <th className="px-4 py-2.5 font-semibold">Bài / nhóm</th>
                                            <th className="hidden px-4 py-2.5 font-semibold md:table-cell">Trạng thái</th>
                                            <th className="hidden px-4 py-2.5 font-semibold lg:table-cell">Phiên bản</th>
                                            <th className="hidden px-4 py-2.5 font-semibold lg:table-cell">Góp ý mở</th>
                                            <th className="hidden px-4 py-2.5 font-semibold lg:table-cell">Cập nhật</th>
                                            <th className="hidden px-4 py-2.5 md:table-cell" />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-line">
                                        {visiblePapers.map((paper) => (
                                            <PaperRow
                                                key={paper.id}
                                                paper={paper}
                                                isAdvisor={isAdvisor}
                                                downloading={downloadingId === paper.id}
                                                onDownload={() => void downloadFinal(paper)}
                                            />
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    {isAdvisor && <MembersPanel conference={conference} onChange={setConference} />}
                </div>
            </main>

            {isEditing && (
                <ConferenceSettingsDialog
                    conference={conference}
                    onClose={() => setIsEditing(false)}
                    onSaved={setConference}
                />
            )}

            {isAddingPaper && (
                <AddPaperDialog
                    conference={conference}
                    attachedProjectIds={attachedProjectIds}
                    onClose={() => setIsAddingPaper(false)}
                    onCreated={() => {
                        setIsAddingPaper(false);
                        void load();
                    }}
                />
            )}

            {confirmDialog}
        </div>
    );
}

function PaperRow({
    paper,
    isAdvisor,
    downloading,
    onDownload,
}: {
    paper: Paper;
    isAdvisor: boolean;
    downloading: boolean;
    onDownload: () => void;
}) {
    const latest = latestVersion(paper);
    const openComments = openCommentCount(paper);
    const reviewHref = `/conferences/${paper.conferenceId}/papers/${paper.id}`;

    // Below md the columns collapse: status and actions move under the title.
    const actions = (
        <>
            {(paper.status === 'approved' || paper.status === 'completed') && (
                <Button
                    size="sm"
                    variant={paper.status === 'completed' ? 'secondary' : 'primary'}
                    className="whitespace-nowrap"
                    onClick={onDownload}
                    loading={downloading}
                >
                    {!downloading && <Download className="size-3.5" aria-hidden />}
                    Tải final
                </Button>
            )}
            {!isAdvisor && (
                <Link
                    href={`/editor/${paper.projectId}`}
                    className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:border-brand hover:bg-canvas-accent"
                >
                    <PencilLine className="size-3.5" aria-hidden />
                    Mở editor
                </Link>
            )}
            {latest && (
                <Link
                    href={reviewHref}
                    className={cn(
                        'inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded px-3 text-[13px] font-medium transition-opacity',
                        isAdvisor && paper.status === 'submitted'
                            ? 'bg-brand text-brand-ink hover:opacity-90'
                            : 'border border-line-strong bg-surface text-ink hover:border-brand hover:bg-canvas-accent'
                    )}
                >
                    <MessageSquareText className="size-3.5" aria-hidden />
                    {isAdvisor && paper.status === 'submitted' ? 'Duyệt bài' : 'Xem góp ý'}
                </Link>
            )}
        </>
    );

    return (
        <tr className="align-top transition-colors hover:bg-surface-muted/60">
            <td className="px-4 py-3">
                <Link href={reviewHref} className="font-semibold text-ink hover:text-brand">
                    {paper.title}
                </Link>
                <p className="mt-0.5 text-[12px] text-ink-muted [overflow-wrap:anywhere]">
                    {paper.groupName} · {paper.memberEmails.join(', ')}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 md:hidden">
                    <PaperStatusBadge status={paper.status} />
                </div>
                <p className="mt-1.5 text-[11.5px] text-ink-subtle lg:hidden">
                    {latest ? `v${latest.number}` : 'Chưa gửi bản nào'}
                    {openComments > 0 && ` · ${openComments} góp ý mở`} · {formatRelativeTime(paper.updatedAt)}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 md:hidden">{actions}</div>
            </td>
            <td className="hidden px-4 py-3 md:table-cell">
                <PaperStatusBadge status={paper.status} />
            </td>
            <td className="hidden px-4 py-3 tabular-nums text-ink-muted lg:table-cell">
                {latest ? `v${latest.number}` : '—'}
            </td>
            <td className="hidden px-4 py-3 lg:table-cell">
                {openComments > 0 ? (
                    <span className="inline-flex items-center gap-1 font-medium text-danger-ink">
                        <MessageSquareText className="size-3.5" aria-hidden />
                        {openComments}
                    </span>
                ) : (
                    <span className="text-ink-subtle">0</span>
                )}
            </td>
            <td className="hidden px-4 py-3 text-ink-muted lg:table-cell">{formatRelativeTime(paper.updatedAt)}</td>
            <td className="hidden px-4 py-3 md:table-cell">
                <div className="flex flex-wrap items-center justify-end gap-1.5">{actions}</div>
            </td>
        </tr>
    );
}

function MembersPanel({
    conference,
    onChange,
}: {
    conference: Conference;
    onChange: (conference: Conference) => void;
}) {
    const [draft, setDraft] = useState('');
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const inviteUrl =
        conference.inviteCode && typeof window !== 'undefined'
            ? `${window.location.origin}/conferences/join/${conference.inviteCode}`
            : '';

    const run = async (action: () => Promise<Conference>) => {
        setBusy(true);
        setError(null);
        try {
            onChange(await action());
            return true;
        } catch (saveError) {
            setError(conferenceErrorMessage(saveError));
            return false;
        } finally {
            setBusy(false);
        }
    };

    const save = (emails: string[]) => run(() => conferenceService.setMembers(conference.id, emails));

    const add = async (event: React.FormEvent) => {
        event.preventDefault();
        const emails = parseEmails(draft);
        if (emails.length === 0) {
            setError('Email không hợp lệ.');
            return;
        }
        if (await save([...conference.memberEmails, ...emails])) {
            setDraft('');
        }
    };

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(inviteUrl);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            setError('Không sao chép được, hãy chọn và copy thủ công.');
        }
    };

    const regenerate = () => {
        if (window.confirm('Tạo link mới? Link cũ sẽ không dùng được nữa.')) {
            void run(() => conferenceService.regenerateInvite(conference.id));
        }
    };

    return (
        <aside className="h-fit rounded-xl border border-line-strong bg-surface p-4 shadow-card">
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <Link2 className="size-4 text-brand" aria-hidden />
                Link mời
            </h2>
            <p className="mt-1 text-xs text-ink-muted">Gửi link này cho sinh viên; họ đăng nhập rồi bấm tham gia.</p>
            <div className="mt-2 flex gap-1.5">
                <input
                    readOnly
                    value={inviteUrl}
                    aria-label="Link mời"
                    onFocus={(event) => event.currentTarget.select()}
                    className="h-9 min-w-0 flex-1 rounded-lg border border-line-strong bg-surface-muted px-2.5 font-mono text-[11.5px] text-ink-muted"
                />
                <Button size="sm" className="h-9" onClick={() => void copyLink()} aria-label="Sao chép link">
                    {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                </Button>
                <Button
                    size="sm"
                    variant="secondary"
                    className="h-9"
                    onClick={regenerate}
                    disabled={busy}
                    aria-label="Tạo link mới"
                    title="Tạo link mới"
                >
                    <RefreshCw className="size-4" aria-hidden />
                </Button>
            </div>

            <h2 className="mt-5 flex items-center gap-2 border-t border-line pt-4 text-sm font-bold text-ink">
                <Users className="size-4 text-brand" aria-hidden />
                Sinh viên ({conference.memberEmails.length})
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
                Hoặc thêm trực tiếp bằng email — người được thêm sẽ nhận thông báo.
            </p>

            <form onSubmit={add} className="mt-3 flex gap-2">
                <Input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="email@gm.uit.edu.vn"
                    aria-label="Email sinh viên"
                    className="h-9"
                />
                <Button type="submit" size="sm" className="h-9 shrink-0" loading={busy} aria-label="Thêm sinh viên">
                    {!busy && <UserRoundPlus className="size-4" aria-hidden />}
                </Button>
            </form>
            {error && <p className="mt-2 text-xs font-medium text-danger-ink">{error}</p>}

            <ul className="mt-3 divide-y divide-line">
                {conference.memberEmails.map((email) => (
                    <li key={email} className="flex items-center gap-2 py-2 text-[13px] text-ink">
                        <span className="min-w-0 flex-1 truncate">{email}</span>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => void save(conference.memberEmails.filter((item) => item !== email))}
                            aria-label={`Xoá ${email}`}
                            className="grid size-7 cursor-pointer place-items-center rounded text-ink-subtle transition-colors hover:bg-danger-soft hover:text-danger-ink disabled:opacity-50"
                        >
                            <Trash2 className="size-3.5" aria-hidden />
                        </button>
                    </li>
                ))}
            </ul>
        </aside>
    );
}

function AddPaperDialog({
    conference,
    attachedProjectIds,
    onClose,
    onCreated,
}: {
    conference: Conference;
    attachedProjectIds: string[];
    onClose: () => void;
    onCreated: () => void;
}) {
    const router = useRouter();
    const { user } = useAuthStore();
    const hasTemplate = Boolean(conference.templateContent);
    const [mode, setMode] = useState<'template' | 'existing'>(hasTemplate ? 'template' : 'existing');
    const [projects, setProjects] = useState<IProject[] | null>(null);
    const [projectId, setProjectId] = useState('');
    const [title, setTitle] = useState('');
    const [groupName, setGroupName] = useState('');
    const [teammates, setTeammates] = useState<string[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (mode !== 'existing' || projects) return;

        projectService
            .getAll('all')
            .then((response) =>
                setProjects(
                    (response.projects ?? []).filter(
                        (project) => (project.status ?? 'active') === 'active' && !attachedProjectIds.includes(project.id)
                    )
                )
            )
            .catch(() => {
                setProjects([]);
                setError('Không tải được danh sách project.');
            });
    }, [attachedProjectIds, mode, projects]);

    const selfEmail = user?.email.toLowerCase() ?? '';
    const otherMembers = conference.memberEmails.filter((email) => email !== selfEmail);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setSubmitting(true);
        setError(null);
        try {
            const targetProjectId =
                mode === 'template' ? await createProjectFromTemplate(title, conference.templateContent) : projectId;
            await conferenceService.createPaper(conference.id, {
                projectId: targetProjectId,
                title: title || projects?.find((project) => project.id === projectId)?.title || '',
                groupName,
                memberEmails: teammates,
            });

            if (mode === 'template') {
                router.push(`/editor/${targetProjectId}`);
            } else {
                onCreated();
            }
        } catch (createError) {
            setError(conferenceErrorMessage(createError, 'Không thêm được bài.'));
            setSubmitting(false);
        }
    };

    const modeClass = (active: boolean) =>
        cn(
            'flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5',
            active ? 'border-brand bg-brand-soft/50' : 'border-line-strong'
        );

    return (
        <Modal
            title="Thêm bài của nhóm"
            subtitle={conference.name}
            icon={<FilePlus2 className="size-[18px]" aria-hidden />}
            onClose={onClose}
        >
            <form onSubmit={submit} className="flex flex-col gap-4">
                <fieldset className="grid gap-2">
                    {hasTemplate && (
                        <label className={modeClass(mode === 'template')}>
                            <input
                                type="radio"
                                name="mode"
                                checked={mode === 'template'}
                                onChange={() => setMode('template')}
                                className="mt-1 accent-[var(--color-brand)]"
                            />
                            <span>
                                <span className="block text-[13px] font-semibold text-ink">Tạo project mới từ template</span>
                                <span className="block text-xs text-ink-muted">
                                    main.tex dùng template {conference.templateName}, mở editor ngay sau khi tạo.
                                </span>
                            </span>
                        </label>
                    )}
                    <label className={modeClass(mode === 'existing')}>
                        <input
                            type="radio"
                            name="mode"
                            checked={mode === 'existing'}
                            onChange={() => setMode('existing')}
                            className="mt-1 accent-[var(--color-brand)]"
                        />
                        <span>
                            <span className="block text-[13px] font-semibold text-ink">Dùng project có sẵn</span>
                            <span className="block text-xs text-ink-muted">Gắn một project bạn đang viết vào hội nghị.</span>
                        </span>
                    </label>
                </fieldset>

                {mode === 'existing' && (
                    <label className="flex flex-col gap-1.5">
                        <span className="text-sm font-semibold text-ink-muted">
                            Project LaTeX <span className="text-danger-ink">*</span>
                        </span>
                        <select
                            required
                            value={projectId}
                            onChange={(event) => {
                                setProjectId(event.target.value);
                                const project = projects?.find((item) => item.id === event.target.value);
                                if (project && !title) setTitle(project.title);
                            }}
                            disabled={!projects}
                            className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-line"
                        >
                            <option value="">{projects ? '— Chọn project —' : 'Đang tải…'}</option>
                            {projects?.map((project) => (
                                <option key={project.id} value={project.id}>
                                    {project.title}
                                </option>
                            ))}
                        </select>
                        {projects?.length === 0 && (
                            <span className="text-xs text-ink-subtle">Không còn project nào để gắn.</span>
                        )}
                    </label>
                )}

                <Input
                    label="Tên bài"
                    required={mode === 'template'}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder={mode === 'template' ? 'VD: Vietnamese AI-Text Detection' : 'Mặc định lấy theo tên project'}
                    maxLength={200}
                />
                <Input
                    label="Tên nhóm"
                    value={groupName}
                    onChange={(event) => setGroupName(event.target.value)}
                    placeholder="VD: Nhóm A"
                    maxLength={80}
                />

                {otherMembers.length > 0 && (
                    <fieldset>
                        <legend className="text-sm font-semibold text-ink-muted">Thành viên cùng nhóm</legend>
                        <div className="mt-2 grid gap-1.5">
                            {otherMembers.map((email) => (
                                <label key={email} className="flex min-w-0 cursor-pointer items-center gap-2 text-[13px] text-ink">
                                    <input
                                        type="checkbox"
                                        checked={teammates.includes(email)}
                                        onChange={(event) =>
                                            setTeammates((current) =>
                                                event.target.checked
                                                    ? [...current, email]
                                                    : current.filter((item) => item !== email)
                                            )
                                        }
                                        className="shrink-0 accent-[var(--color-brand)]"
                                    />
                                    <span className="min-w-0 break-all">{email}</span>
                                </label>
                            ))}
                        </div>
                        <p className="mt-1.5 text-xs text-ink-subtle">
                            Nhớ chia sẻ project cho các bạn này để cùng chỉnh sửa.
                        </p>
                    </fieldset>
                )}

                <StatusMessage type={error ? 'error' : null} text={error ?? undefined} />

                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>
                        Huỷ
                    </Button>
                    <Button
                        type="submit"
                        loading={submitting}
                        disabled={mode === 'existing' ? !projectId : !title.trim()}
                    >
                        {mode === 'template' ? 'Tạo và mở editor' : 'Thêm bài'}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
