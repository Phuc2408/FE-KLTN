'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    CalendarClock,
    Check,
    ChevronsDownUp,
    ChevronsUpDown,
    Copy,
    Download,
    ExternalLink,
    FileCode2,
    FilePlus2,
    GraduationCap,
    Link2,
    Loader2,
    PencilLine,
    RefreshCw,
    Ruler,
    Settings2,
    Share2,
    Trash2,
    UserRound,
    UserRoundPlus,
    Users,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Input';
import { SearchInput } from '@/components/ui/SearchInput';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { SHARING_ENABLED } from '@/lib/capabilities';
import { cn } from '@/lib/cn';
import { normalizeForSearch } from '@/lib/format';
import { projectService } from '@/features/projects/services/project.service';
import type { IProject } from '@/features/projects/types/project.type';
import { ShareProjectDialog } from '@/features/sharing';
import { useAuthStore } from '@/stores/useAuthStore';
import { conferenceService } from '../services/conference.service';
import { fillTemplate } from '../templates';
import type { Conference, ConferenceGroup, ConferenceRole, Paper, PaperStatus } from '../types/conference.type';
import {
    approvedVersion,
    conferenceErrorMessage,
    deleteConferenceConfirmation,
    finalFileName,
    formatDeadline,
    PAPER_STATUS_META,
    saveBlob,
} from '../utils/paper';
import { createProjectFromTemplate } from '../utils/project';
import { BACK_TO_CONFERENCES, ConferenceContent, ConferencePage } from './ConferenceHeader';
import { useConferenceWorkspace } from './ConferenceWorkspace';
import { ConferenceSettingsDialog } from './ConferenceSettingsDialog';
import { AddGroupMembersDialog, EditPaperDialog, GroupNameDialog } from './GroupDialogs';
import { GroupSection } from './GroupSection';
import { Modal, parseEmails } from './Modal';
import { MyGroupCard } from './MyGroupCard';
import type { PaperAction } from './PaperActionsMenu';

type StatusFilter = 'all' | PaperStatus;

const STATUS_FILTERS: StatusFilter[] = ['all', 'submitted', 'changes_requested', 'approved', 'completed', 'draft'];

/** Groups waiting on the advisor come first, then the rest by name. */
const urgency = (papers: Paper[]) =>
    papers.some((paper) => paper.status === 'submitted') ? 0
        : papers.some((paper) => paper.status === 'changes_requested') ? 1
            : 2;

export default function ConferenceDetailPage({ conferenceId }: { conferenceId: string }) {
    const router = useRouter();
    const { basePath } = useConferenceWorkspace();
    const [conference, setConference] = useState<Conference | null>(null);
    const [groups, setGroups] = useState<ConferenceGroup[]>([]);
    const [papers, setPapers] = useState<Paper[]>([]);
    const [ungroupedEmails, setUngroupedEmails] = useState<string[]>([]);
    const [role, setRole] = useState<ConferenceRole | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [filter, setFilter] = useState<StatusFilter>('all');
    const [query, setQuery] = useState('');
    /** Groups the advisor opened; null until the first load picks a default. */
    const [expanded, setExpanded] = useState<Set<string> | null>(null);
    const [isAddingPaper, setIsAddingPaper] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [downloadingId, setDownloadingId] = useState<string | null>(null);
    const [groupDialog, setGroupDialog] = useState<{ kind: 'create' } | { kind: 'rename' | 'members'; group: ConferenceGroup } | null>(null);
    const [editingPaper, setEditingPaper] = useState<Paper | null>(null);
    const [sharingPaper, setSharingPaper] = useState<Paper | null>(null);
    const { user } = useAuthStore();
    const { confirm, confirmDialog } = useConfirmDialog();
    const selfEmail = user?.email.trim().toLowerCase() ?? '';

    const load = useCallback(async () => {
        try {
            const detail = await conferenceService.get(conferenceId);
            setConference(detail.conference);
            setGroups(detail.groups);
            setPapers(detail.papers);
            setUngroupedEmails(detail.ungroupedEmails);
            setRole(detail.currentUserRole);
            // Open what needs the advisor; with only a few groups, open them all.
            setExpanded((current) => current ?? new Set(
                detail.groups
                    .filter((group) => detail.groups.length <= 3
                        || detail.papers.some((paper) => paper.groupId === group.id && paper.status === 'submitted'))
                    .map((group) => group.id)
            ));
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

    useEffect(() => {
        const refresh = () => { void load(); };
        const onStorage = (event: StorageEvent) => {
            if (event.key === null || event.key === 'kltn-mock-conferences-v1') refresh();
        };
        window.addEventListener('storage', onStorage);
        window.addEventListener('focus', refresh);
        return () => {
            window.removeEventListener('storage', onStorage);
            window.removeEventListener('focus', refresh);
        };
    }, [load]);

    const papersByGroup = useMemo(() => {
        const map = new Map<string, Paper[]>();
        papers.forEach((paper) => map.set(paper.groupId, [...(map.get(paper.groupId) ?? []), paper]));
        return map;
    }, [papers]);

    const report = (message: string) => {
        setError(null);
        setNotice(message);
    };
    const fail = (failure: unknown, fallback: string) => {
        setNotice(null);
        setError(conferenceErrorMessage(failure, fallback));
    };

    const replaceGroup = (next: ConferenceGroup) =>
        setGroups((current) => current.map((item) => (item.id === next.id ? next : item)));

    const downloadFinal = async (paper: Paper) => {
        const version = approvedVersion(paper);
        if (!conference || !version) return;

        setDownloadingId(paper.id);
        try {
            const blob = await conferenceService.getVersionPdf(paper.id, version.id);
            saveBlob(blob, finalFileName(conference.name, paper, version.number));
        } catch (downloadError) {
            fail(downloadError, 'Không tải được bản final.');
        } finally {
            setDownloadingId(null);
        }
    };

    const removePaper = async (paper: Paper) => {
        const confirmed = await confirm({
            title: 'Gỡ bài khỏi hội nghị?',
            subject: paper.title,
            description: 'Các bản PDF đã gửi, góp ý và lịch sử duyệt của bài sẽ bị xoá. Project LaTeX vẫn giữ nguyên trong danh sách dự án.',
            confirmLabel: 'Gỡ bài',
        });
        if (!confirmed) return;

        try {
            await conferenceService.removePaper(paper.id);
            setPapers((current) => current.filter((item) => item.id !== paper.id));
            report(`Đã gỡ “${paper.title}” khỏi hội nghị.`);
        } catch (removeError) {
            fail(removeError, 'Không gỡ được bài.');
        }
    };

    const paperActions = (paper: Paper): PaperAction[] => {
        if (role === 'advisor') {
            return [];
        }
        if (role === 'admin') {
            return [{ label: 'Gỡ bài khỏi hội nghị', icon: Trash2, tone: 'danger', onSelect: () => void removePaper(paper) }];
        }
        const approved = paper.status === 'approved' || paper.status === 'completed';
        return [
            { label: 'Đổi tên bài', icon: PencilLine, onSelect: () => setEditingPaper(paper) },
            ...(SHARING_ENABLED ? [{ label: 'Chia sẻ project', icon: Share2, onSelect: () => setSharingPaper(paper) }] : []),
            {
                label: 'Gỡ khỏi hội nghị',
                icon: Trash2,
                tone: 'danger',
                onSelect: () => void removePaper(paper),
                disabledReason: approved ? 'Bài đã được duyệt, chỉ Admin mới gỡ được.' : undefined,
            },
        ];
    };

    const table = { actionsFor: paperActions, downloadingId, onDownload: (paper: Paper) => void downloadFinal(paper) };

    // ---------------------------------------------------------------- groups

    const copyGroupLink = async (group: ConferenceGroup) => {
        if (!group.inviteCode) return;
        try {
            await navigator.clipboard.writeText(`${window.location.origin}/conferences/join/${group.inviteCode}`);
            report(`Đã sao chép link mời vào ${group.name}. Sinh viên mở link là vào hội nghị và vào luôn nhóm.`);
        } catch {
            setError('Không sao chép được link, hãy thử lại.');
        }
    };

    const regenerateGroupLink = async (group: ConferenceGroup) => {
        const confirmed = await confirm({
            title: 'Tạo link nhóm mới?',
            subject: group.name,
            description: 'Link cũ của nhóm sẽ không dùng được nữa. Thành viên hiện tại vẫn ở trong nhóm.',
            confirmLabel: 'Tạo link mới',
        });
        if (!confirmed || !conference) return;
        try {
            replaceGroup(await conferenceService.regenerateGroupInvite(conference.id, group.id));
            report(`Đã tạo link mới cho ${group.name}.`);
        } catch (regenerateError) {
            fail(regenerateError, 'Không tạo được link mới.');
        }
    };

    const remindGroup = async (group: ConferenceGroup) => {
        if (!conference) return;
        try {
            await conferenceService.remindGroup(conference.id, group.id);
            report(`Đã gửi nhắc nhở cho ${group.name}.`);
        } catch (remindError) {
            fail(remindError, 'Không gửi được nhắc nhở.');
        }
    };

    const deleteGroup = async (group: ConferenceGroup) => {
        const confirmed = await confirm({
            title: 'Xoá nhóm?',
            subject: group.name,
            description: 'Thành viên của nhóm vẫn ở trong hội nghị, chuyển sang “chưa có nhóm”. Link mời của nhóm sẽ không dùng được nữa.',
            confirmLabel: 'Xoá nhóm',
        });
        if (!confirmed || !conference) return;
        try {
            await conferenceService.deleteGroup(conference.id, group.id);
            await load();
            report(`Đã xoá ${group.name}.`);
        } catch (deleteError) {
            fail(deleteError, 'Không xoá được nhóm.');
        }
    };

    /** The advisor takes anyone out; a student only leaves. */
    const removeMember = async (group: ConferenceGroup, email: string) => {
        const leaving = email === selfEmail;
        const confirmed = await confirm(leaving
            ? {
                title: 'Rời nhóm?',
                subject: group.name,
                description: 'Bạn sẽ không thấy các bài của nhóm trong hội nghị nữa. Quyền vào các project vẫn giữ cho tới khi chủ project gỡ.',
                confirmLabel: 'Rời nhóm',
            }
            : {
                title: 'Bỏ khỏi nhóm?',
                subject: email,
                description: `Bạn ấy vẫn ở trong hội nghị nhưng không còn thấy các bài của ${group.name}.`,
                confirmLabel: 'Bỏ khỏi nhóm',
            });
        if (!confirmed || !conference) return;
        try {
            await conferenceService.removeGroupMember(conference.id, group.id, email);
            await load();
            report(leaving ? `Bạn đã rời ${group.name}.` : `Đã bỏ ${email} khỏi ${group.name}.`);
        } catch (removeError) {
            fail(removeError, 'Không cập nhật được nhóm.');
        }
    };

    const deleteConference = async () => {
        if (!conference || !(await confirm(deleteConferenceConfirmation(conference.name)))) return;

        try {
            await conferenceService.remove(conference.id);
            router.push(basePath);
        } catch (deleteError) {
            fail(deleteError, 'Không xoá được hội nghị.');
        }
    };

    if (loading) {
        return (
            <ConferencePage back={BACK_TO_CONFERENCES}>
                <div className="grid place-items-center py-32" role="status">
                    <Loader2 className="size-7 animate-spin text-brand" aria-hidden />
                    <span className="sr-only">Đang tải hội nghị</span>
                </div>
            </ConferencePage>
        );
    }

    if (!conference || !role) {
        return (
            <ConferencePage back={BACK_TO_CONFERENCES}>
                <ConferenceContent className="py-16">
                    <StatusMessage type="error" text={error ?? 'Không tìm thấy hội nghị.'} />
                    <Link href={basePath} className="mt-4 inline-block text-sm font-semibold text-brand">
                        ← Về danh sách hội nghị
                    </Link>
                </ConferenceContent>
            </ConferencePage>
        );
    }

    const isAdvisor = role !== 'student';
    const canManage = user?.role === 'admin';
    const deadline = formatDeadline(conference.deadline);
    const myGroup = isAdvisor ? null : groups.find((group) => group.memberEmails.includes(selfEmail)) ?? null;

    return (
        <ConferencePage back={BACK_TO_CONFERENCES}>
            <ConferenceContent>
                {/* Conference Hero Header: Solid white card with high contrast against the canvas background */}
                <div className="rounded-2xl border border-line-strong bg-surface p-6 sm:p-8 shadow-card">
                    <div className="flex flex-wrap items-start justify-between gap-5">
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 py-1 text-xs font-semibold text-ink-muted">
                                    <GraduationCap className="size-3.5 text-brand" aria-hidden />
                                    Hội nghị khoa học
                                </span>
                                <span
                                    className={cn(
                                        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border',
                                        isAdvisor
                                            ? 'bg-accent-soft text-accent-soft-ink border-accent-line/40'
                                            : 'bg-surface-muted text-ink-muted border-line'
                                    )}
                                >
                                    {canManage ? 'Quản trị hội nghị' : isAdvisor ? 'Giảng viên review' : 'Tác giả'}
                                </span>
                            </div>

                            <h1 className="mt-3 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-ink [overflow-wrap:anywhere]">
                                {conference.name}
                            </h1>

                            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-ink-muted">
                                <span className={cn('inline-flex items-center gap-1.5 font-medium', deadline.overdue && 'text-danger-ink')}>
                                    <CalendarClock className="size-4 text-ink-subtle" aria-hidden />
                                    Deadline: {deadline.label}
                                    {deadline.daysLeft !== null &&
                                        (deadline.overdue ? ' · đã qua' : ` · còn ${deadline.daysLeft} ngày`)}
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <UserRound className="size-4 text-ink-subtle" aria-hidden />
                                    Giảng viên: <strong className="font-semibold text-ink">{conference.reviewers.map(reviewer => reviewer.name || reviewer.email).join(', ') || 'Chưa phân công'}</strong>
                                </span>
                                {conference.website && (
                                    <a
                                        href={conference.website}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                                    >
                                        Website <ExternalLink className="size-3.5" aria-hidden />
                                    </a>
                                )}
                            </div>

                            {conference.description && (
                                <p className="mt-3 max-w-3xl whitespace-pre-wrap text-sm leading-relaxed text-ink-muted [overflow-wrap:anywhere]">
                                    {conference.description}
                                </p>
                            )}
                        </div>

                        {canManage && (
                            <div className="flex shrink-0 items-center gap-2">
                                {groups.length > 0 && (
                                    <Button onClick={() => setGroupDialog({ kind: 'create' })} className="shadow-xs">
                                        <Users className="size-4" aria-hidden />
                                        Tạo nhóm
                                    </Button>
                                )}
                                <Button variant="secondary" onClick={() => setIsEditing(true)} className="shadow-xs">
                                    <Settings2 className="size-4" aria-hidden />
                                    Cài đặt
                                </Button>
                                <Button
                                    variant="ghost"
                                    onClick={() => void deleteConference()}
                                    aria-label="Xoá hội nghị"
                                    title="Xoá hội nghị"
                                    className="text-danger-ink hover:bg-danger-soft hover:text-danger-ink"
                                >
                                    <Trash2 className="size-4" aria-hidden />
                                </Button>
                            </div>
                        )}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-[12.5px]">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 py-1 font-medium text-ink shadow-2xs">
                            <FileCode2 className="size-3.5 text-brand" aria-hidden />
                            Template: <strong>{conference.templateName}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 py-1 font-medium text-ink shadow-2xs">
                            <Ruler className="size-3.5 text-brand" aria-hidden />
                            {conference.maxPages ? `Tối đa ${conference.maxPages} trang` : 'Không giới hạn số trang'}
                        </span>
                        {conference.templateContent && (
                            <button
                                type="button"
                                onClick={() =>
                                    saveBlob(
                                        new Blob([fillTemplate(conference.templateContent, conference.name)], { type: 'text/x-tex' }),
                                        'main.tex'
                                    )
                                }
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-brand/30 bg-surface px-3 py-1 text-xs font-semibold text-brand transition-colors hover:bg-canvas-accent shadow-2xs"
                            >
                                <Download className="size-3.5" aria-hidden />
                                Tải template .tex
                            </button>
                        )}
                    </div>
                </div>

                <StatusMessage
                    type={error ? 'error' : notice ? 'success' : null}
                    text={error ?? notice ?? undefined}
                    className="mt-6"
                />

                {isAdvisor ? (
                    <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
                        <AdvisorGroups
                            groups={groups}
                            papersByGroup={papersByGroup}
                            paperCount={papers.length}
                            filter={filter}
                            onFilterChange={setFilter}
                            query={query}
                            onQueryChange={setQuery}
                            expanded={expanded ?? new Set()}
                            onExpandedChange={setExpanded}
                            renderGroup={(group, visiblePapers, isOpen, toggle) => (
                                <GroupSection
                                    key={group.id}
                                    group={group}
                                    papers={visiblePapers}
                                    allPapers={papersByGroup.get(group.id) ?? []}
                                    expanded={isOpen}
                                    onToggle={toggle}
                                    onCopyLink={() => void copyGroupLink(group)}
                                    onAddMembers={() => setGroupDialog({ kind: 'members', group })}
                                    onRename={() => setGroupDialog({ kind: 'rename', group })}
                                    onRemind={() => void remindGroup(group)}
                                    onRegenerateLink={() => void regenerateGroupLink(group)}
                                    onDelete={() => void deleteGroup(group)}
                                    onRemoveMember={(email) => void removeMember(group, email)}
                                    table={table}
                                    canManage={canManage}
                                />
                            )}
                            onCreateGroup={canManage ? () => setGroupDialog({ kind: 'create' }) : undefined}
                        />
                        {canManage && <MembersPanel
                            conference={conference}
                            ungroupedEmails={ungroupedEmails}
                            onChange={() => void load()}
                        />}
                    </div>
                ) : myGroup ? (
                    <div className="mt-8">
                        <MyGroupCard
                            group={myGroup}
                            papers={papersByGroup.get(myGroup.id) ?? []}
                            selfEmail={selfEmail}
                            onAddMembers={() => setGroupDialog({ kind: 'members', group: myGroup })}
                            onRename={() => setGroupDialog({ kind: 'rename', group: myGroup })}
                            onLeave={() => void removeMember(myGroup, selfEmail)}
                            onAddPaper={() => setIsAddingPaper(true)}
                            table={table}
                        />
                    </div>
                ) : (
                    <section className="mt-8 rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-14 text-center shadow-card">
                        <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-line bg-canvas-accent text-brand shadow-2xs">
                            <Users className="size-7" aria-hidden />
                        </div>
                        <p className="mt-4 text-base font-bold text-ink">Bạn chưa thuộc nhóm nào trong hội nghị này</p>
                        <p className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-ink-muted">
                            Nhờ Admin phân nhóm hoặc tham gia qua link mời nhóm do Admin cung cấp.
                        </p>
                    </section>
                )}
            </ConferenceContent>

            {isEditing && (
                <ConferenceSettingsDialog conference={conference} onClose={() => setIsEditing(false)} onSaved={setConference} />
            )}

            {groupDialog?.kind === 'create' && (
                <GroupNameDialog
                    conference={conference}
                    onClose={() => setGroupDialog(null)}
                    onSaved={(group) => {
                        setGroupDialog(null);
                        setGroups((current) => [...current, group].sort((first, second) => first.name.localeCompare(second.name, 'vi')));
                        setExpanded((current) => new Set(current).add(group.id));
                        void load();
                        report(isAdvisor
                            ? `Đã tạo ${group.name}. Bấm “Link nhóm” để sao chép link mời gửi cho sinh viên.`
                            : `Đã tạo ${group.name}. Bấm “Thêm thành viên” để mời các bạn vào nhóm.`);
                    }}
                />
            )}
            {groupDialog?.kind === 'rename' && (
                <GroupNameDialog
                    conference={conference}
                    group={groupDialog.group}
                    onClose={() => setGroupDialog(null)}
                    onSaved={() => {
                        setGroupDialog(null);
                        void load();
                        report('Đã đổi tên nhóm.');
                    }}
                />
            )}
            {groupDialog?.kind === 'members' && (
                <AddGroupMembersDialog
                    conference={conference}
                    group={groupDialog.group}
                    groupPapers={papersByGroup.get(groupDialog.group.id) ?? []}
                    candidates={ungroupedEmails}
                    isAdvisor={isAdvisor}
                    onClose={() => setGroupDialog(null)}
                    onSaved={(_, message) => {
                        setGroupDialog(null);
                        void load();
                        report(message);
                    }}
                />
            )}

            {editingPaper && (
                <EditPaperDialog
                    paper={editingPaper}
                    onClose={() => setEditingPaper(null)}
                    onSaved={(saved) => {
                        setEditingPaper(null);
                        setPapers((current) => current.map((item) => (item.id === saved.id ? saved : item)));
                        report('Đã đổi tên bài.');
                    }}
                />
            )}

            {sharingPaper && (
                <ShareProjectDialog open projectId={sharingPaper.projectId} projectTitle={sharingPaper.title} onClose={() => setSharingPaper(null)} />
            )}

            {isAddingPaper && myGroup && (
                <AddPaperDialog
                    conference={conference}
                    group={myGroup}
                    attachedProjectIds={papers.map((paper) => paper.projectId)}
                    onClose={() => setIsAddingPaper(false)}
                    onCreated={() => {
                        setIsAddingPaper(false);
                        void load();
                    }}
                />
            )}

            {confirmDialog}
        </ConferencePage>
    );
}

/**
 * The advisor's view: every group, most pressing first, each collapsed to a
 * summary line until opened. Searching or filtering by status narrows the
 * groups and opens those that match.
 */
function AdvisorGroups({
    groups,
    papersByGroup,
    paperCount,
    filter,
    onFilterChange,
    query,
    onQueryChange,
    expanded,
    onExpandedChange,
    renderGroup,
    onCreateGroup,
}: {
    groups: ConferenceGroup[];
    papersByGroup: Map<string, Paper[]>;
    paperCount: number;
    filter: StatusFilter;
    onFilterChange: (filter: StatusFilter) => void;
    query: string;
    onQueryChange: (query: string) => void;
    expanded: Set<string>;
    onExpandedChange: (expanded: Set<string>) => void;
    renderGroup: (group: ConferenceGroup, papers: Paper[], isOpen: boolean, toggle: () => void) => React.ReactNode;
    onCreateGroup?: () => void;
}) {
    const term = normalizeForSearch(query);
    const narrowing = filter !== 'all' || term.length > 0;
    const allPapers = [...papersByGroup.values()].flat();
    const pending = allPapers.filter((paper) => paper.status === 'submitted').length;
    const counts = allPapers.reduce<Record<PaperStatus, number>>(
        (result, paper) => ({ ...result, [paper.status]: result[paper.status] + 1 }),
        { draft: 0, submitted: 0, changes_requested: 0, approved: 0, completed: 0 }
    );

    const shown = groups
        .map((group) => {
            const groupPapers = papersByGroup.get(group.id) ?? [];
            const byStatus = filter === 'all' ? groupPapers : groupPapers.filter((paper) => paper.status === filter);
            if (!term) {
                return { group, papers: byStatus, matches: filter === 'all' || byStatus.length > 0 };
            }
            // A match on the group itself (name or member) keeps all of its papers.
            const groupMatches = normalizeForSearch(group.name).includes(term)
                || group.memberEmails.some((email) => email.includes(term));
            const papersMatching = groupMatches ? byStatus : byStatus.filter((paper) => normalizeForSearch(paper.title).includes(term));
            return { group, papers: papersMatching, matches: (groupMatches && filter === 'all') || papersMatching.length > 0 };
        })
        .filter(({ matches }) => matches)
        .sort((first, second) =>
            urgency(papersByGroup.get(first.group.id) ?? []) - urgency(papersByGroup.get(second.group.id) ?? [])
            || first.group.name.localeCompare(second.group.name, 'vi'));

    const allOpen = shown.length > 0 && shown.every(({ group }) => expanded.has(group.id));
    const toggle = (groupId: string) => {
        const next = new Set(expanded);
        if (next.has(groupId)) next.delete(groupId); else next.add(groupId);
        onExpandedChange(next);
    };

    return (
        <section className="min-w-0">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="shrink-0 text-[13px] text-ink-muted">
                    <strong className="text-ink">{groups.length}</strong> nhóm · <strong className="text-ink">{paperCount}</strong> bài
                    {pending > 0 && <> · <strong className="text-accent-soft-ink">{pending} chờ duyệt</strong></>}
                </p>
                <div className="flex w-full min-w-0 items-center gap-2 sm:ml-auto sm:max-w-md">
                    <SearchInput value={query} onChange={onQueryChange} placeholder="Tìm nhóm, bài hoặc email…" label="Tìm nhóm hoặc bài" className="min-w-0 flex-1" />
                    {shown.length > 0 && !narrowing && (
                        <Button
                            size="sm"
                            variant="ghost"
                            className="h-9 shrink-0"
                            onClick={() => onExpandedChange(allOpen ? new Set() : new Set(shown.map(({ group }) => group.id)))}
                            title={allOpen ? 'Thu gọn tất cả' : 'Mở tất cả'}
                            aria-label={allOpen ? 'Thu gọn tất cả nhóm' : 'Mở tất cả nhóm'}
                        >
                            {allOpen ? <ChevronsDownUp className="size-4" aria-hidden /> : <ChevronsUpDown className="size-4" aria-hidden />}
                        </Button>
                    )}
                </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-1.5">
                {STATUS_FILTERS.map((value) => (
                    <button
                        key={value}
                        type="button"
                        onClick={() => onFilterChange(value)}
                        aria-pressed={filter === value}
                        className={cn(
                            'cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-all shadow-2xs',
                            filter === value
                                ? 'bg-brand text-brand-ink shadow-xs ring-2 ring-brand-ring/25'
                                : 'border border-slate-200 bg-surface text-slate-600 hover:border-slate-300 hover:text-slate-900'
                        )}
                    >
                        {value === 'all' ? `Tất cả (${allPapers.length})` : `${PAPER_STATUS_META[value].label} (${counts[value]})`}
                    </button>
                ))}
            </div>

            <div className="mt-4 grid gap-3">
                {groups.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-surface px-6 py-14 text-center shadow-xs">
                        <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-slate-200 bg-slate-100 text-brand shadow-2xs">
                            <Users className="size-7" aria-hidden />
                        </div>
                        <p className="mt-4 text-base font-bold text-ink">Chưa có nhóm nào</p>
                        <p className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-ink-muted">
                            Admin tạo nhóm và gửi link mời cho sinh viên tham gia.
                        </p>
                        {onCreateGroup && <Button className="mt-5 shadow-xs" onClick={onCreateGroup}>
                            <Users className="size-4" aria-hidden />
                            Tạo nhóm
                        </Button>}
                    </div>
                ) : shown.length === 0 ? (
                    <p className="rounded-2xl border border-slate-200 bg-surface px-6 py-10 text-center text-[13px] text-ink-muted shadow-2xs">
                        Không có nhóm hay bài nào khớp.
                    </p>
                ) : (
                    shown.map(({ group, papers }) =>
                        renderGroup(group, papers, narrowing || expanded.has(group.id), () => toggle(group.id))
                    )
                )}
            </div>
        </section>
    );
}

function MembersPanel({
    conference,
    ungroupedEmails,
    onChange,
}: {
    conference: Conference;
    ungroupedEmails: string[];
    onChange: () => void;
}) {
    const [draft, setDraft] = useState('');
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [inviteCode, setInviteCode] = useState(conference.inviteCode);
    const inviteUrl = inviteCode && typeof window !== 'undefined' ? `${window.location.origin}/conferences/join/${inviteCode}` : '';
    const ungrouped = new Set(ungroupedEmails);

    const run = async (action: () => Promise<Conference>) => {
        setBusy(true);
        setError(null);
        try {
            const saved = await action();
            setInviteCode(saved.inviteCode);
            onChange();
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
        <aside className="h-fit rounded-2xl border border-slate-200 bg-surface p-5 shadow-xs">
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <Link2 className="size-4 text-brand" aria-hidden />
                Link mời vào hội nghị
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
                Vào hội nghị nhưng chưa vào nhóm nào. Để xếp thẳng vào nhóm, dùng “Link nhóm” ở từng nhóm.
            </p>
            <div className="mt-3 flex gap-1.5">
                <input
                    readOnly
                    value={inviteUrl}
                    aria-label="Link mời vào hội nghị"
                    onFocus={(event) => event.currentTarget.select()}
                    className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-[11.5px] text-ink-muted focus:border-brand focus:outline-none"
                />
                <Button size="sm" className="h-9 shadow-xs" onClick={() => void copyLink()} aria-label="Sao chép link">
                    {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                </Button>
                <Button size="sm" variant="secondary" className="h-9 shadow-xs" onClick={regenerate} disabled={busy} aria-label="Tạo link mới" title="Tạo link mới">
                    <RefreshCw className="size-4" aria-hidden />
                </Button>
            </div>

            <h2 className="mt-6 flex items-center gap-2 border-t border-slate-200 pt-5 text-sm font-bold text-ink">
                <Users className="size-4 text-brand" aria-hidden />
                Sinh viên ({conference.memberEmails.length})
                {ungroupedEmails.length > 0 && (
                    <span className="ml-auto rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 shadow-2xs">
                        {ungroupedEmails.length} chưa có nhóm
                    </span>
                )}
            </h2>
            <p className="mt-1 text-xs text-ink-muted">Thêm bằng email — người được thêm sẽ nhận thông báo.</p>

            <form onSubmit={add} className="mt-3 flex gap-2">
                <Input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="email@gm.uit.edu.vn"
                    aria-label="Email sinh viên"
                    className="h-9"
                />
                <Button type="submit" size="sm" className="h-9 shrink-0 shadow-xs" loading={busy} aria-label="Thêm sinh viên">
                    {!busy && <UserRoundPlus className="size-4" aria-hidden />}
                </Button>
            </form>
            {error && <p className="mt-2 text-xs font-medium text-danger-ink">{error}</p>}

            <ul className="mt-4 max-h-96 divide-y divide-slate-100 overflow-y-auto pr-1">
                {conference.memberEmails.map((email) => (
                    <li key={email} className="flex items-center gap-2.5 py-2.5 text-[13px] text-ink">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-700 uppercase">
                            {email[0]}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-medium">{email}</span>
                        {ungrouped.has(email) && (
                            <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800">
                                Chưa có nhóm
                            </span>
                        )}
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => void save(conference.memberEmails.filter((item) => item !== email))}
                            aria-label={`Xoá ${email}`}
                            className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-ink-subtle transition-colors hover:bg-danger-soft hover:text-danger-ink disabled:opacity-50"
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
    group,
    attachedProjectIds,
    onClose,
    onCreated,
}: {
    conference: Conference;
    group: ConferenceGroup;
    attachedProjectIds: string[];
    onClose: () => void;
    onCreated: () => void;
}) {
    const router = useRouter();
    const hasTemplate = Boolean(conference.templateContent);
    const [mode, setMode] = useState<'template' | 'existing'>(hasTemplate ? 'template' : 'existing');
    const [projects, setProjects] = useState<IProject[] | null>(null);
    const [projectId, setProjectId] = useState('');
    const [title, setTitle] = useState('');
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
        cn('flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5', active ? 'border-brand bg-brand-soft/50' : 'border-line-strong');

    return (
        <Modal title="Thêm bài của nhóm" subtitle={`${group.name} · ${conference.name}`} icon={<FilePlus2 className="size-[18px]" aria-hidden />} onClose={onClose}>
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
                        {projects?.length === 0 && <span className="text-xs text-ink-subtle">Không còn project nào để gắn.</span>}
                        <span className="text-xs text-ink-muted">Mỗi hội nghị dùng project riêng. Muốn dùng nội dung từ hội nghị khác, hãy tạo bản sao hoặc chép sang project mới trước khi gắn.</span>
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
                <p className="text-xs text-ink-subtle">
                    Bài thuộc {group.name}, cả nhóm cùng thấy. Nhớ chia sẻ project cho các bạn trong nhóm để cùng chỉnh sửa.
                </p>

                <StatusMessage type={error ? 'error' : null} text={error ?? undefined} />

                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>Huỷ</Button>
                    <Button type="submit" loading={submitting} disabled={mode === 'existing' ? !projectId : !title.trim()}>
                        {mode === 'template' ? 'Tạo và mở editor' : 'Thêm bài'}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
