'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Link2, PencilLine, UserRoundPlus, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { SHARING_ENABLED } from '@/lib/capabilities';
import { editorService } from '@/features/editor/services/editor.service';
import { sharingService } from '@/features/sharing';
import { conferenceService } from '../services/conference.service';
import type { Conference, ConferenceGroup, Paper } from '../types/conference.type';
import { conferenceErrorMessage } from '../utils/paper';
import { Modal, parseEmails } from './Modal';

/** A conference member creates a group, or renames their group. */
export function GroupNameDialog({
    conference,
    group,
    onClose,
    onSaved,
}: {
    conference: Conference;
    /** Absent when creating. */
    group?: ConferenceGroup;
    onClose: () => void;
    onSaved: (group: ConferenceGroup) => void;
}) {
    const [name, setName] = useState(group?.name ?? '');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setSaving(true);
        setError(null);
        try {
            onSaved(group
                ? await conferenceService.renameGroup(conference.id, group.id, name)
                : await conferenceService.createGroup(conference.id, name));
        } catch (saveError) {
            setError(conferenceErrorMessage(saveError, 'Không lưu được nhóm.'));
            setSaving(false);
        }
    };

    return (
        <Modal
            title={group ? 'Đổi tên nhóm' : 'Tạo nhóm'}
            subtitle={conference.name}
            icon={<Users className="size-[18px]" aria-hidden />}
            onClose={onClose}
        >
            <form onSubmit={submit} className="flex flex-col gap-4">
                <Input
                    label="Tên nhóm"
                    required
                    autoFocus
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="VD: Nhóm 1 – AI Text Detection"
                    maxLength={80}
                />
                {!group && (
                    <p className="text-xs text-ink-muted">
                        Thành viên tạo nhóm sẽ tự vào nhóm. Sau khi tạo, dùng “Thêm thành viên” để mời các bạn khác.
                    </p>
                )}
                <StatusMessage type={error ? 'error' : null} text={error ?? undefined} />
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>Huỷ</Button>
                    <Button type="submit" loading={saving} disabled={!name.trim()}>{group ? 'Lưu' : 'Tạo nhóm'}</Button>
                </div>
            </form>
        </Modal>
    );
}

/** The group renames one of its papers. */
export function EditPaperDialog({
    paper,
    onClose,
    onSaved,
}: {
    paper: Paper;
    onClose: () => void;
    onSaved: (paper: Paper) => void;
}) {
    const [title, setTitle] = useState(paper.title);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setSaving(true);
        setError(null);
        try {
            onSaved(await conferenceService.updatePaper(paper.id, { title }));
        } catch (saveError) {
            setError(conferenceErrorMessage(saveError, 'Không lưu được tên bài.'));
            setSaving(false);
        }
    };

    return (
        <Modal title="Đổi tên bài" subtitle={paper.groupName} icon={<PencilLine className="size-[18px]" aria-hidden />} onClose={onClose}>
            <form onSubmit={submit} className="flex flex-col gap-4">
                <Input label="Tên bài" required autoFocus value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} />
                <StatusMessage type={error ? 'error' : null} text={error ?? undefined} />
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>Huỷ</Button>
                    <Button type="submit" loading={saving} disabled={!title.trim()}>Lưu</Button>
                </div>
            </form>
        </Modal>
    );
}

interface InviteLink {
    email: string;
    projectTitle: string;
    url: string;
}

/**
 * Adds people to the group by e-mail, or by picking classmates who joined the
 * conference without a group; someone not yet in the conference joins it too.
 * A student can also invite them into the group's projects they own, since
 * being in the group does not by itself let anyone open a project. No e-mail
 * is sent yet, so the invitation links are shown to pass on.
 */
export function AddGroupMembersDialog({
    conference,
    group,
    groupPapers,
    candidates,
    isAdvisor,
    onClose,
    onSaved,
}: {
    conference: Conference;
    group: ConferenceGroup;
    groupPapers: Paper[];
    /** Conference students in no group. */
    candidates: string[];
    isAdvisor: boolean;
    onClose: () => void;
    onSaved: (group: ConferenceGroup, message: string) => void;
}) {
    const [picked, setPicked] = useState<string[]>([]);
    const [typed, setTyped] = useState('');
    const selected = Array.from(new Set([...picked, ...parseEmails(typed)]))
        .filter((email) => !group.memberEmails.includes(email));
    // The group's papers whose project the current user owns; null until known.
    const [ownedPapers, setOwnedPapers] = useState<Paper[] | null>(isAdvisor || !SHARING_ENABLED ? [] : null);
    const [inviteToProjects, setInviteToProjects] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<{ group: ConferenceGroup; links: InviteLink[]; message: string } | null>(null);
    const [copied, setCopied] = useState<string | null>(null);

    useEffect(() => {
        if (ownedPapers !== null) return;
        let active = true;
        Promise.all(groupPapers.map((paper) =>
            editorService.getProject(paper.projectId)
                .then((project) => (project.currentUserRole === 'owner' ? paper : null))
                .catch(() => null)
        )).then((papers) => {
            if (active) setOwnedPapers(papers.filter((paper): paper is Paper => paper !== null));
        });
        return () => {
            active = false;
        };
    }, [groupPapers, ownedPapers]);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setSaving(true);
        setError(null);

        let saved: ConferenceGroup;
        try {
            saved = await conferenceService.addGroupMembers(conference.id, group.id, selected);
        } catch (saveError) {
            setError(conferenceErrorMessage(saveError, 'Không thêm được thành viên.'));
            setSaving(false);
            return;
        }

        const links: InviteLink[] = [];
        const failed = new Set<string>();
        if (inviteToProjects && ownedPapers && ownedPapers.length > 0) {
            for (const paper of ownedPapers) {
                for (const email of selected) {
                    try {
                        const invitation = await sharingService.invite(paper.projectId, email, 'editor');
                        if (invitation.inviteUrl) {
                            links.push({ email, projectTitle: paper.title, url: new URL(invitation.inviteUrl, window.location.origin).toString() });
                        }
                    } catch (inviteError) {
                        // Someone already in the project needs no invitation.
                        if ((inviteError as { code?: string } | null)?.code !== 'MEMBER_ALREADY_EXISTS') {
                            failed.add(paper.title);
                        }
                    }
                }
            }
        }

        const message = [
            `Đã thêm ${selected.length} thành viên vào ${saved.name}.`,
            failed.size > 0 ? `Chưa mời được vào ${[...failed].join(', ')} — thử lại trong “Chia sẻ project”.` : '',
        ].filter(Boolean).join(' ');

        if (links.length > 0) {
            setResult({ group: saved, links, message });
            setSaving(false);
        } else {
            onSaved(saved, message);
        }
    };

    const copy = async (link: InviteLink) => {
        try {
            await navigator.clipboard.writeText(link.url);
            setCopied(link.url);
        } catch {
            setError('Không sao chép được, hãy chọn và copy thủ công.');
        }
    };

    if (result) {
        return (
            <Modal title="Gửi link mời vào project" subtitle={result.group.name} icon={<Link2 className="size-[18px]" aria-hidden />} onClose={() => onSaved(result.group, result.message)}>
                <div className="flex flex-col gap-3">
                    <p className="text-[13px] text-ink-muted">
                        Hệ thống chưa gửi email, hãy gửi mỗi bạn link của mình. Họ đăng nhập đúng email đó rồi bấm nhận lời mời.
                    </p>
                    <ul className="grid max-h-72 gap-2 overflow-y-auto">
                        {result.links.map((link) => (
                            <li key={link.url} className="flex items-center gap-2 rounded-lg border border-line-strong px-3 py-2">
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[13px] text-ink">{link.email}</span>
                                    <span className="block truncate text-xs text-ink-subtle">{link.projectTitle}</span>
                                </span>
                                <Button size="sm" variant="secondary" onClick={() => void copy(link)} aria-label={`Sao chép link mời ${link.email} vào ${link.projectTitle}`}>
                                    {copied === link.url ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                                    {copied === link.url ? 'Đã chép' : 'Sao chép'}
                                </Button>
                            </li>
                        ))}
                    </ul>
                    <StatusMessage type={error ? 'error' : null} text={error ?? undefined} />
                    <div className="flex justify-end">
                        <Button onClick={() => onSaved(result.group, result.message)}>Xong</Button>
                    </div>
                </div>
            </Modal>
        );
    }

    const notOwned = groupPapers.length - (ownedPapers?.length ?? 0);

    return (
        <Modal title="Thêm thành viên" subtitle={group.name} icon={<UserRoundPlus className="size-[18px]" aria-hidden />} onClose={onClose}>
            <form onSubmit={submit} className="flex flex-col gap-4">
                <div>
                    <Input
                        label="Email"
                        autoFocus
                        value={typed}
                        onChange={(event) => setTyped(event.target.value)}
                        placeholder="ban1@gm.uit.edu.vn, ban2@gm.uit.edu.vn"
                    />
                    <p className="mt-1.5 text-xs text-ink-muted">
                        Nhiều email cách nhau bằng dấu phẩy. Người chưa ở trong hội nghị sẽ được thêm vào hội nghị luôn.
                    </p>
                </div>

                {candidates.length > 0 && (
                    <fieldset>
                        <legend className="text-sm font-semibold text-ink-muted">Hoặc chọn sinh viên đã vào hội nghị, chưa có nhóm</legend>
                        <div className="mt-2 grid max-h-52 gap-1.5 overflow-y-auto pr-1">
                            {candidates.map((email) => (
                                <label key={email} className="flex min-w-0 cursor-pointer items-center gap-2 text-[13px] text-ink">
                                    <input
                                        type="checkbox"
                                        checked={picked.includes(email)}
                                        onChange={(event) =>
                                            setPicked((current) =>
                                                event.target.checked ? [...current, email] : current.filter((item) => item !== email)
                                            )
                                        }
                                        className="shrink-0 accent-[var(--color-brand)]"
                                    />
                                    <span className="min-w-0 break-all">{email}</span>
                                </label>
                            ))}
                        </div>
                    </fieldset>
                )}

                {!isAdvisor && selected.length > 0 && ownedPapers && ownedPapers.length > 0 && (
                    <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-line-strong bg-surface-muted px-3 py-2.5 text-[13px] text-ink">
                        <input
                            type="checkbox"
                            checked={inviteToProjects}
                            onChange={(event) => setInviteToProjects(event.target.checked)}
                            className="mt-0.5 shrink-0 accent-[var(--color-brand)]"
                        />
                        <span>
                            Mời vào {ownedPapers.length} project của nhóm mà bạn là chủ, với quyền chỉnh sửa
                            <span className="block text-xs text-ink-muted">Để các bạn mới mở được editor của bài.</span>
                        </span>
                    </label>
                )}
                {!isAdvisor && selected.length > 0 && ownedPapers !== null && notOwned > 0 && (
                    <p className="text-xs text-ink-muted">
                        {notOwned} project khác của nhóm do bạn khác làm chủ: nhờ họ dùng “Chia sẻ project” để mời.
                    </p>
                )}

                <StatusMessage type={error ? 'error' : null} text={error ?? undefined} />
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>Huỷ</Button>
                    <Button type="submit" loading={saving} disabled={selected.length === 0}>Thêm</Button>
                </div>
            </form>
        </Modal>
    );
}
