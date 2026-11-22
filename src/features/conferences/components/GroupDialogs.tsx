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
import { useT } from '@/lib/i18n';

/** Admin creates or renames a student group. */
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
    const { t } = useT();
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
            setError(conferenceErrorMessage(saveError, t("Could not save the group.")));
            setSaving(false);
        }
    };

    return (
        <Modal
            title={group ? t("Rename group") : t("New group")}
            subtitle={conference.name}
            icon={<Users className="size-[18px]" aria-hidden />}
            onClose={onClose}
        >
            <form onSubmit={submit} className="flex flex-col gap-4">
                <Input
                    label={t("Group name")}
                    required
                    autoFocus
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder={t("E.g. Group 1 – AI Text Detection")}
                    maxLength={80}
                />
                {!group && (
                    <p className="text-xs text-ink-muted">{t("After creating the group, use “Add members” to place students in it.")}</p>
                )}
                <StatusMessage type={error ? 'error' : null} text={error ?? undefined} />
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>{t("Cancel")}</Button>
                    <Button type="submit" loading={saving} disabled={!name.trim()}>{group ? t("Save") : t("Create group")}</Button>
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
    const { t } = useT();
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
            setError(conferenceErrorMessage(saveError, t("Could not save the paper title.")));
            setSaving(false);
        }
    };

    return (
        <Modal title={t("Rename paper")} subtitle={paper.groupName} icon={<PencilLine className="size-[18px]" aria-hidden />} onClose={onClose}>
            <form onSubmit={submit} className="flex flex-col gap-4">
                <Input label={t("Paper title")} required autoFocus value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} />
                <StatusMessage type={error ? 'error' : null} text={error ?? undefined} />
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>{t("Cancel")}</Button>
                    <Button type="submit" loading={saving} disabled={!title.trim()}>{t("Save")}</Button>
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
    const { t } = useT();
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
            setError(conferenceErrorMessage(saveError, t("Could not add the members.")));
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
            selected.length === 1
                ? t("Added 1 member to {name}.", { name: saved.name })
                : t("Added {count} members to {name}.", { count: selected.length, name: saved.name }),
            failed.size > 0 ? t("Could not invite them to {projects}; try again from “Share project”.", { projects: [...failed].join(', ') }) : '',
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
            setError(t("Could not copy. Select the link and copy it by hand."));
        }
    };

    if (result) {
        return (
            <Modal title={t("Send project invite links")} subtitle={result.group.name} icon={<Link2 className="size-[18px]" aria-hidden />} onClose={() => onSaved(result.group, result.message)}>
                <div className="flex flex-col gap-3">
                    <p className="text-[13px] text-ink-muted">{t("No emails are sent yet, so send each person their own link. They sign in with that email and accept the invitation.")}</p>
                    <ul className="grid max-h-72 gap-2 overflow-y-auto">
                        {result.links.map((link) => (
                            <li key={link.url} className="flex items-center gap-2 rounded-lg border border-line-strong px-3 py-2">
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[13px] text-ink">{link.email}</span>
                                    <span className="block truncate text-xs text-ink-subtle">{link.projectTitle}</span>
                                </span>
                                <Button size="sm" variant="secondary" onClick={() => void copy(link)} aria-label={t("Copy the invite link for {email} to {projectTitle}", { email: link.email, projectTitle: link.projectTitle })}>
                                    {copied === link.url ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                                    {copied === link.url ? t("Copied") : t("Copy")}
                                </Button>
                            </li>
                        ))}
                    </ul>
                    <StatusMessage type={error ? 'error' : null} text={error ?? undefined} />
                    <div className="flex justify-end">
                        <Button onClick={() => onSaved(result.group, result.message)}>{t("Xong")}</Button>
                    </div>
                </div>
            </Modal>
        );
    }

    const notOwned = groupPapers.length - (ownedPapers?.length ?? 0);

    return (
        <Modal title={t("Add members")} subtitle={group.name} icon={<UserRoundPlus className="size-[18px]" aria-hidden />} onClose={onClose}>
            <form onSubmit={submit} className="flex flex-col gap-4">
                <div>
                    <Input
                        label={t("Email")}
                        autoFocus
                        value={typed}
                        onChange={(event) => setTyped(event.target.value)}
                        placeholder="ban1@gm.uit.edu.vn, ban2@gm.uit.edu.vn"
                    />
                    <p className="mt-1.5 text-xs text-ink-muted">{t("Separate several emails with commas. Anyone not yet in the conference is added to it as well.")}</p>
                </div>

                {candidates.length > 0 && (
                    <fieldset>
                        <legend className="text-sm font-semibold text-ink-muted">{t("Or pick students in the conference who have no group")}</legend>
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
                        <span>{ownedPapers.length === 1
                            ? t("Invite them as editors to the group’s {count} project that you own", { count: ownedPapers.length })
                            : t("Invite them as editors to the group’s {count} projects that you own", { count: ownedPapers.length })}<span className="block text-xs text-ink-muted">{t("So the new members can open the paper in the editor.")}</span>
                        </span>
                    </label>
                )}
                {!isAdvisor && selected.length > 0 && ownedPapers !== null && notOwned > 0 && (
                    <p className="text-xs text-ink-muted">{notOwned === 1
                        ? t("{count} other project of the group is owned by someone else: ask them to invite through “Share project”.", { count: notOwned })
                        : t("{count} other projects of the group are owned by someone else: ask them to invite through “Share project”.", { count: notOwned })}</p>
                )}

                <StatusMessage type={error ? 'error' : null} text={error ?? undefined} />
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>{t("Cancel")}</Button>
                    <Button type="submit" loading={saving} disabled={selected.length === 0}>{t("Add")}</Button>
                </div>
            </form>
        </Modal>
    );
}
