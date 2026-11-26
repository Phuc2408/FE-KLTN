'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    CalendarClock,
    Check,
    ChevronLeft,
    ChevronRight,
    ChevronsDownUp,
    ChevronsUpDown,
    Copy,
    Download,
    ExternalLink,
    FileCode2,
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
import { usePersistentFlag } from '@/lib/usePersistentFlag';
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
    deadlineSummary,
    formatDeadline,
    PAPER_STATUS_META,
    saveBlob,
} from '../utils/paper';
import { AddPaperDialog } from './AddPaperDialog';
import { BACK_TO_CONFERENCES, ConferenceContent, ConferencePage } from './ConferenceHeader';
import { useConferenceWorkspace } from './ConferenceWorkspace';
import { ConferenceSettingsDialog } from './ConferenceSettingsDialog';
import { AddGroupMembersDialog, EditPaperDialog, GroupNameDialog } from './GroupDialogs';
import { GroupSection } from './GroupSection';
import { parseEmails } from './Modal';
import { MyGroupCard } from './MyGroupCard';
import type { PaperAction } from './PaperActionsMenu';
import { ReviewerList } from './ReviewerList';
import { useT } from '@/lib/i18n';

type StatusFilter = 'all' | PaperStatus;

const STATUS_FILTERS: StatusFilter[] = ['all', 'submitted', 'changes_requested', 'approved', 'completed', 'draft'];

/** Groups waiting on the advisor come first, then the rest by name. */
const urgency = (papers: Paper[]) =>
    papers.some((paper) => paper.status === 'submitted') ? 0
        : papers.some((paper) => paper.status === 'changes_requested') ? 1
            : 2;

export default function ConferenceDetailPage({ conferenceId }: { conferenceId: string }) {
    const { t } = useT();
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
    // The admin can fold the invite link and student list into a slim rail to give the papers more width.
    const [showMembers, setShowMembers] = usePersistentFlag('conference-members-panel', true);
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
            setError(conferenceErrorMessage(loadError, t("Could not load the conference.")));
        } finally {
            setLoading(false);
        }
    }, [conferenceId, t]);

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
            fail(downloadError, t("Could not download the final version."));
        } finally {
            setDownloadingId(null);
        }
    };

    const removePaper = async (paper: Paper) => {
        const confirmed = await confirm({
            title: t("Remove the paper from the conference?"),
            subject: paper.title,
            description: t("Its submitted PDFs, comments and review history will be deleted. The LaTeX project stays in your projects."),
            confirmLabel: t("Remove paper"),
        });
        if (!confirmed) return;

        try {
            await conferenceService.removePaper(paper.id);
            setPapers((current) => current.filter((item) => item.id !== paper.id));
            report(t("Removed “{title}” from the conference.", { title: paper.title }));
        } catch (removeError) {
            fail(removeError, t("Could not remove the paper."));
        }
    };

    const paperActions = (paper: Paper): PaperAction[] => {
        if (role === 'advisor') {
            return [];
        }
        if (role === 'admin') {
            return [{ label: t("Remove from conference"), icon: Trash2, tone: 'danger', onSelect: () => void removePaper(paper) }];
        }
        const approved = paper.status === 'approved' || paper.status === 'completed';
        return [
            { label: t("Rename paper"), icon: PencilLine, onSelect: () => setEditingPaper(paper) },
            ...(SHARING_ENABLED ? [{ label: t("Share project"), icon: Share2, onSelect: () => setSharingPaper(paper) }] : []),
            {
                label: t("Remove from conference"),
                icon: Trash2,
                tone: 'danger',
                onSelect: () => void removePaper(paper),
                disabledReason: approved ? t("The paper is approved; only an administrator can remove it.") : undefined,
            },
        ];
    };

    const table = { actionsFor: paperActions, downloadingId, onDownload: (paper: Paper) => void downloadFinal(paper) };

    // ---------------------------------------------------------------- groups

    const copyGroupLink = async (group: ConferenceGroup) => {
        if (!group.inviteCode) return;
        try {
            await navigator.clipboard.writeText(`${window.location.origin}/conferences/join/${group.inviteCode}`);
            report(t("Copied the invite link for {name}. Students who open it join the conference and this group.", { name: group.name }));
        } catch {
            setError(t("Could not copy the link. Please try again."));
        }
    };

    const regenerateGroupLink = async (group: ConferenceGroup) => {
        const confirmed = await confirm({
            title: t("Create a new group link?"),
            subject: group.name,
            description: t("The group’s old link will stop working. Current members stay in the group."),
            confirmLabel: t("Create new link"),
        });
        if (!confirmed || !conference) return;
        try {
            replaceGroup(await conferenceService.regenerateGroupInvite(conference.id, group.id));
            report(t("Created a new link for {name}.", { name: group.name }));
        } catch (regenerateError) {
            fail(regenerateError, t("Could not create a new link."));
        }
    };

    const remindGroup = async (group: ConferenceGroup) => {
        if (!conference) return;
        try {
            await conferenceService.remindGroup(conference.id, group.id);
            report(t("Sent a reminder to {name}.", { name: group.name }));
        } catch (remindError) {
            fail(remindError, t("Could not send the reminder."));
        }
    };

    const deleteGroup = async (group: ConferenceGroup) => {
        const confirmed = await confirm({
            title: t("Delete group?"),
            subject: group.name,
            description: t("Its members stay in the conference without a group. The group’s invite link will stop working."),
            confirmLabel: t("Delete group"),
        });
        if (!confirmed || !conference) return;
        try {
            await conferenceService.deleteGroup(conference.id, group.id);
            await load();
            report(t("Deleted {name}.", { name: group.name }));
        } catch (deleteError) {
            fail(deleteError, t("Could not delete the group."));
        }
    };

    /** The advisor takes anyone out; a student only leaves. */
    const removeMember = async (group: ConferenceGroup, email: string) => {
        const leaving = email === selfEmail;
        const confirmed = await confirm(leaving
            ? {
                title: t("Leave the group?"),
                subject: group.name,
                description: t("You will no longer see the group’s papers in this conference. You keep access to its projects until their owners remove you."),
                confirmLabel: t("Leave group"),
            }
            : {
                title: t("Remove from the group?"),
                subject: email,
                description: t("They stay in the conference but no longer see the papers of {name}.", { name: group.name }),
                confirmLabel: t("Remove from group"),
            });
        if (!confirmed || !conference) return;
        try {
            await conferenceService.removeGroupMember(conference.id, group.id, email);
            await load();
            report(leaving ? t("You left {name}.", { name: group.name }) : t("Removed {email} from {name}.", { email, name: group.name }));
        } catch (removeError) {
            fail(removeError, t("Could not update the group."));
        }
    };

    const deleteConference = async () => {
        if (!conference || !(await confirm(deleteConferenceConfirmation(conference.name)))) return;

        try {
            await conferenceService.remove(conference.id);
            router.push(basePath);
        } catch (deleteError) {
            fail(deleteError, t("Could not delete the conference."));
        }
    };

    if (loading) {
        return (
            <ConferencePage back={BACK_TO_CONFERENCES}>
                <div className="grid place-items-center py-32" role="status">
                    <Loader2 className="size-7 animate-spin text-brand" aria-hidden />
                    <span className="sr-only">{t("Loading the conference")}</span>
                </div>
            </ConferencePage>
        );
    }

    if (!conference || !role) {
        return (
            <ConferencePage back={BACK_TO_CONFERENCES}>
                <ConferenceContent className="py-16">
                    <StatusMessage type="error" text={error ?? t("Conference not found.")} />
                    <Link href={basePath} className="mt-4 inline-block text-sm font-semibold text-brand">{t("← Back to conferences")}</Link>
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
                                    <GraduationCap className="size-3.5 text-brand" aria-hidden />{t("Academic conference")}</span>
                                <span
                                    className={cn(
                                        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border',
                                        isAdvisor
                                            ? 'bg-accent-soft text-accent-soft-ink border-accent-line/40'
                                            : 'bg-surface-muted text-ink-muted border-line'
                                    )}
                                >
                                    {canManage ? t("Administrator") : isAdvisor ? t("Reviewer") : t("Author")}
                                </span>
                            </div>

                            <h1 className="mt-3 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-ink [overflow-wrap:anywhere]">
                                {conference.name}
                            </h1>

                            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-ink-muted">
                                <span className={cn('inline-flex items-center gap-1.5 font-medium', deadline.overdue && 'text-danger-ink')}>
                                    <CalendarClock className="size-4 text-ink-subtle" aria-hidden />{deadlineSummary(deadline, t)}
                                </span>
                                <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
                                    <UserRound className="size-4 shrink-0 text-ink-subtle" aria-hidden />
                                    <span className="shrink-0">{t("Lecturers:")}</span>
                                    <ReviewerList reviewers={conference.reviewers} />
                                </span>
                                {conference.website && (
                                    <a
                                        href={conference.website}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                                    >{t("Website")}{" "}<ExternalLink className="size-3.5" aria-hidden />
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
                                        <Users className="size-4" aria-hidden />{t("New group")}</Button>
                                )}
                                <Button variant="secondary" onClick={() => setIsEditing(true)} className="shadow-xs">
                                    <Settings2 className="size-4" aria-hidden />{t("Settings")}</Button>
                                <Button
                                    variant="ghost"
                                    onClick={() => void deleteConference()}
                                    aria-label={t("Delete conference")}
                                    title={t("Delete conference")}
                                    className="text-danger-ink hover:bg-danger-soft hover:text-danger-ink"
                                >
                                    <Trash2 className="size-4" aria-hidden />
                                </Button>
                            </div>
                        )}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-[12.5px]">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 py-1 font-medium text-ink shadow-2xs">
                            <FileCode2 className="size-3.5 text-brand" aria-hidden />{t("Template:")}{" "}<strong>{conference.templateName}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 py-1 font-medium text-ink shadow-2xs">
                            <Ruler className="size-3.5 text-brand" aria-hidden />
                            {conference.maxPages ? t("At most {maxPages} pages", { maxPages: conference.maxPages }) : t("No page limit")}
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
                                <Download className="size-3.5" aria-hidden />{t("Download template .tex")}</button>
                        )}
                    </div>
                </div>

                <StatusMessage
                    type={error ? 'error' : notice ? 'success' : null}
                    text={error ?? notice ?? undefined}
                    className="mt-6"
                />

                {isAdvisor ? (
                    // From lg up the invite and student panel stays on the right, open or folded into a rail.
                    <div className={cn('mt-8 grid grid-cols-[minmax(0,1fr)] gap-6', canManage && 'lg:grid-cols-[minmax(0,1fr)_auto]')}>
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
                        {canManage && (
                            <div className="relative lg:sticky lg:top-20 lg:self-start">
                                <button
                                    type="button"
                                    onClick={() => setShowMembers((current) => !current)}
                                    aria-controls="conference-members"
                                    aria-expanded={showMembers}
                                    aria-label={showMembers ? t("Collapse the invite link and students") : t("Expand the invite link and students")}
                                    title={showMembers ? t("Collapse") : t("Expand the invite link and students")}
                                    className="absolute -left-3.5 top-5 z-10 hidden size-7 cursor-pointer place-items-center rounded-full border border-line-strong bg-surface text-ink-muted shadow-sm transition-colors hover:border-brand hover:text-brand lg:grid"
                                >
                                    {showMembers ? <ChevronRight className="size-4" aria-hidden /> : <ChevronLeft className="size-4" aria-hidden />}
                                </button>
                                {!showMembers && (
                                    <button
                                        type="button"
                                        onClick={() => setShowMembers(true)}
                                        aria-hidden
                                        tabIndex={-1}
                                        className="hidden w-12 cursor-pointer flex-col items-center gap-4 rounded-2xl border border-slate-200 bg-surface pb-5 pt-14 text-ink-muted shadow-xs transition-colors hover:border-brand hover:text-brand lg:flex"
                                    >
                                        <Link2 className="size-4 text-brand" />
                                        <span className="flex flex-col items-center gap-1">
                                            <Users className="size-4 text-brand" />
                                            <span className="text-[11px] font-semibold tabular-nums">{conference.memberEmails.length}</span>
                                        </span>
                                        <span className="text-xs font-semibold [writing-mode:vertical-rl]">{t("Invite & students")}</span>
                                    </button>
                                )}
                                <MembersPanel
                                    conference={conference}
                                    ungroupedEmails={ungroupedEmails}
                                    onChange={() => void load()}
                                    // Folded, it leaves the side on wide screens; stacked below on narrow ones it stays.
                                    className={cn('lg:w-[260px]', !showMembers && 'lg:hidden')}
                                />
                            </div>
                        )}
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
                        <p className="mt-4 text-base font-bold text-ink">{t("You are not in a group in this conference")}</p>
                        <p className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-ink-muted">{t("Ask an administrator to add you to a group, or join through a group invite link they send you.")}</p>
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
                            ? t("Created {name}. Click “Group link” to copy an invite link for students.", { name: group.name })
                            : t("Created {name}. Click “Add members” to invite classmates.", { name: group.name }));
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
                        report(t("Group renamed."));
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
                        report(t("Paper renamed."));
                    }}
                />
            )}

            {sharingPaper && (
                <ShareProjectDialog open projectId={sharingPaper.projectId} projectTitle={sharingPaper.title} onClose={() => setSharingPaper(null)} />
            )}

            {isAddingPaper && myGroup && !(papersByGroup.get(myGroup.id)?.length) && (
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
    const { t, rich } = useT();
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
            <div className="flex flex-col gap-3">
                <p className="shrink-0 text-[13px] text-ink-muted">
                    {rich("<b>{groups}</b> {groupWord} · <b>{papers}</b> {paperWord}", { b: (chunk) => <strong className="text-ink">{chunk}</strong> }, {
                        groups: groups.length,
                        groupWord: groups.length === 1 ? t("group") : t("groups"),
                        papers: paperCount,
                        paperWord: paperCount === 1 ? t("paper") : t("papers"),
                    })}
                    {pending > 0 && <> · <strong className="text-accent-soft-ink">{t("{pending} awaiting review", { pending })}</strong></>}
                </p>
                <div className="flex w-full min-w-0 items-center gap-2 sm:max-w-md">
                    <SearchInput value={query} onChange={onQueryChange} placeholder={t("Search groups, papers or emails…")} label={t("Search groups or papers")} className="min-w-0 flex-1" />
                    {shown.length > 0 && !narrowing && (
                        <Button
                            size="sm"
                            variant="ghost"
                            className="h-9 shrink-0"
                            onClick={() => onExpandedChange(allOpen ? new Set() : new Set(shown.map(({ group }) => group.id)))}
                            title={allOpen ? t("Collapse all") : t("Expand all")}
                            aria-label={allOpen ? t("Collapse all groups") : t("Expand all groups")}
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
                        {value === 'all' ? t("All ({count})", { count: allPapers.length }) : t("{status} ({count})", { status: t(PAPER_STATUS_META[value].label), count: counts[value] })}
                    </button>
                ))}
            </div>

            <div className="mt-4 grid gap-3">
                {groups.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-surface px-6 py-14 text-center shadow-xs">
                        <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-slate-200 bg-slate-100 text-brand shadow-2xs">
                            <Users className="size-7" aria-hidden />
                        </div>
                        <p className="mt-4 text-base font-bold text-ink">{t("No groups yet")}</p>
                        <p className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-ink-muted">{t("An administrator creates groups and sends students their invite links.")}</p>
                        {onCreateGroup && <Button className="mt-5 shadow-xs" onClick={onCreateGroup}>
                            <Users className="size-4" aria-hidden />{t("New group")}</Button>}
                    </div>
                ) : shown.length === 0 ? (
                    <p className="rounded-2xl border border-slate-200 bg-surface px-6 py-10 text-center text-[13px] text-ink-muted shadow-2xs">{t("No groups or papers match.")}</p>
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
    className,
}: {
    conference: Conference;
    ungroupedEmails: string[];
    onChange: () => void;
    className?: string;
}) {
    const { t } = useT();
    const [draft, setDraft] = useState('');
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [inviteCode, setInviteCode] = useState(conference.inviteCode);
    const { confirm, confirmDialog } = useConfirmDialog();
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
            setError(t("Invalid email address."));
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
            setError(t("Could not copy. Select the link and copy it by hand."));
        }
    };

    const regenerate = async () => {
        const confirmed = await confirm({
            title: t("Create a new invite link?"),
            description: t("The current link stops working, so share the new one with anyone who still needs to join."),
            confirmLabel: t("Create new link"),
            tone: 'default',
            icon: RefreshCw,
        });
        if (confirmed) void run(() => conferenceService.regenerateInvite(conference.id));
    };

    return (
        <aside id="conference-members" className={cn('h-fit rounded-2xl border border-slate-200 bg-surface p-4 shadow-xs', className)}>
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <Link2 className="size-4 text-brand" aria-hidden />{t("Conference invite link")}</h2>
            <p className="mt-1 text-xs text-ink-muted">{t("Joins the conference without a group. To place students straight into a group, use that group’s “Group link”.")}</p>
            <div className="mt-3 flex gap-1.5">
                <input
                    readOnly
                    value={inviteUrl}
                    aria-label={t("Conference invite link")}
                    onFocus={(event) => event.currentTarget.select()}
                    className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-[11.5px] text-ink-muted focus:border-brand focus:outline-none"
                />
                <Button size="sm" className="h-9 shadow-xs" onClick={() => void copyLink()} aria-label={t("Copy link")}>
                    {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                </Button>
                <Button size="sm" variant="secondary" className="h-9 shadow-xs" onClick={() => void regenerate()} disabled={busy} aria-label={t("Create a new link")} title={t("Create a new link")}>
                    <RefreshCw className="size-4" aria-hidden />
                </Button>
            </div>

            <h2 className="mt-6 flex items-center gap-2 border-t border-slate-200 pt-5 text-sm font-bold text-ink">
                <Users className="size-4 text-brand" aria-hidden />{t("Students ({memberEmailsCount})", { memberEmailsCount: conference.memberEmails.length })}{ungroupedEmails.length > 0 && (
                    <span className="ml-auto rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 shadow-2xs">{t("{ungroupedEmailsCount} without a group", { ungroupedEmailsCount: ungroupedEmails.length })}</span>
                )}
            </h2>
            <p className="mt-1 text-xs text-ink-muted">{t("Add by email; each person added gets a notification.")}</p>

            <form onSubmit={add} className="mt-3 flex gap-2">
                <Input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="email@gm.uit.edu.vn"
                    aria-label={t("Student email")}
                    className="h-9"
                />
                <Button type="submit" size="sm" className="h-9 shrink-0 shadow-xs" loading={busy} aria-label={t("Add student")}>
                    {!busy && <UserRoundPlus className="size-4" aria-hidden />}
                </Button>
            </form>
            {error && <p className="mt-2 text-xs font-medium text-danger-ink">{t(error)}</p>}

            <ul className="mt-4 max-h-96 divide-y divide-slate-100 overflow-y-auto pr-1">
                {conference.memberEmails.map((email) => (
                    <li key={email} className="flex items-center gap-2.5 py-2.5 text-[13px] text-ink">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-700 uppercase">
                            {email[0]}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-medium">{email}</span>
                        {ungrouped.has(email) && (
                            <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800">{t("No group")}</span>
                        )}
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => void save(conference.memberEmails.filter((item) => item !== email))}
                            aria-label={t("Remove {email}", { email })}
                            className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-ink-subtle transition-colors hover:bg-danger-soft hover:text-danger-ink disabled:opacity-50"
                        >
                            <Trash2 className="size-3.5" aria-hidden />
                        </button>
                    </li>
                ))}
            </ul>
            {confirmDialog}
        </aside>
    );
}
