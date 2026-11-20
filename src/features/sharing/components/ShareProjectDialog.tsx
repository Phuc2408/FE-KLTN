"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
    Check,
    Copy,
    Loader2,
    Mail,
    ShieldCheck,
    Trash2,
    UserRound,
    UserRoundPlus,
    X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MOCK_MODE } from "@/lib/capabilities";
import { getInitials } from "@/lib/format";
import { projectPermissions } from "@/lib/permissions";
import { sharingService } from "../services/sharing.service";
import type {
    ProjectInvitation,
    ProjectMember,
    ProjectRole,
} from "../types/sharing.type";

type InviteRole = Exclude<ProjectRole, "owner">;

interface ShareProjectDialogProps {
    open: boolean;
    projectId: string;
    projectTitle: string;
    onClose: () => void;
}

const roleLabel: Record<ProjectRole, string> = {
    owner: "Owner",
    editor: "Can edit",
    viewer: "Can view",
};

const errorMessage = (error: unknown) =>
    error instanceof Error
        ? error.message
        : typeof error === "object" && error !== null && "message" in error
          ? String((error as { message: unknown }).message)
          : "The action could not be completed.";

export function ShareProjectDialog({
    open,
    projectId,
    projectTitle,
    onClose,
}: ShareProjectDialogProps) {
    const [members, setMembers] = useState<ProjectMember[]>([]);
    const [invitations, setInvitations] = useState<ProjectInvitation[]>([]);
    const [currentUserRole, setCurrentUserRole] = useState<ProjectRole>("viewer");
    const [email, setEmail] = useState("");
    const [role, setRole] = useState<InviteRole>("editor");
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const dialogRef = useRef<HTMLDivElement>(null);
    const emailRef = useRef<HTMLInputElement>(null);
    const { confirm, confirmDialog } = useConfirmDialog();

    const loadSharing = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const memberResponse = await sharingService.getMembers(projectId);
            setMembers(memberResponse.members);
            setCurrentUserRole(memberResponse.currentUserRole);

            if (memberResponse.currentUserRole === "owner") {
                const invitationResponse = await sharingService.getInvitations(projectId);
                setInvitations(invitationResponse.invitations);
            } else {
                setInvitations([]);
            }
        } catch (loadError) {
            setError(errorMessage(loadError));
        } finally {
            setLoading(false);
        }
    }, [projectId]);

    useEffect(() => {
        if (!open) return;

        void loadSharing();
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        document.addEventListener("keydown", handleEscape);
        window.setTimeout(() => emailRef.current?.focus(), 0);

        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", handleEscape);
        };
    }, [loadSharing, onClose, open]);

    if (!open) return null;

    const canManage = projectPermissions(currentUserRole).canManageSharing;
    const pendingInvitations = invitations.filter((invitation) => invitation.status === "pending");

    const invite = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setError(null);
        try {
            const invitation = await sharingService.invite(projectId, email.trim(), role);
            setInvitations((current) => [invitation, ...current]);
            setEmail("");
            setCopiedId(null);
            emailRef.current?.focus();
        } catch (inviteError) {
            setError(errorMessage(inviteError));
        } finally {
            setSubmitting(false);
        }
    };

    const copyInvitation = async (invitation: ProjectInvitation) => {
        if (!invitation.inviteUrl) return;
        const url = invitation.inviteUrl.startsWith("http")
            ? invitation.inviteUrl
            : `${window.location.origin}${invitation.inviteUrl}`;
        try {
            await navigator.clipboard.writeText(url);
            setCopiedId(invitation.id);
            window.setTimeout(() => setCopiedId((id) => id === invitation.id ? null : id), 1800);
        } catch {
            setError("Could not copy the link. Allow the browser to use the clipboard.");
        }
    };

    const updateRole = async (memberId: string, nextRole: InviteRole) => {
        const snapshot = members;
        setMembers((current) => current.map((member) =>
            member.id === memberId ? { ...member, role: nextRole } : member
        ));
        setBusyId(memberId);
        setError(null);
        try {
            await sharingService.updateMemberRole(projectId, memberId, nextRole);
        } catch (updateError) {
            setMembers(snapshot);
            setError(errorMessage(updateError));
        } finally {
            setBusyId(null);
        }
    };

    const removeMember = async (member: ProjectMember) => {
        const confirmed = await confirm({
            title: "Remove member?",
            subject: member.name,
            description: "They will no longer be able to open the project.",
            confirmLabel: "Remove from project",
        });
        if (!confirmed) return;
        setBusyId(member.id);
        setError(null);
        try {
            await sharingService.removeMember(projectId, member.id);
            setMembers((current) => current.filter((item) => item.id !== member.id));
        } catch (removeError) {
            setError(errorMessage(removeError));
        } finally {
            setBusyId(null);
        }
    };

    const revokeInvitation = async (invitation: ProjectInvitation) => {
        setBusyId(invitation.id);
        setError(null);
        try {
            await sharingService.revokeInvitation(projectId, invitation.id);
            setInvitations((current) => current.filter((item) => item.id !== invitation.id));
        } catch (revokeError) {
            setError(errorMessage(revokeError));
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[var(--z-overlay)] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="share-dialog-title"
                className="flex max-h-[min(760px,calc(100dvh-2rem))] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-line-strong bg-surface-raised shadow-pop"
            >
                <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                                <UserRoundPlus className="size-[18px]" aria-hidden />
                            </span>
                            <div className="min-w-0">
                                <h2 id="share-dialog-title" className="text-base font-bold text-ink">
                                    Share project
                                </h2>
                                <p className="truncate text-[13px] text-ink-muted">{projectTitle}</p>
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close the share dialog"
                        className="grid size-8 shrink-0 cursor-pointer place-items-center rounded text-ink-subtle transition-colors hover:bg-canvas-accent hover:text-ink"
                    >
                        <X className="size-5" aria-hidden />
                    </button>
                </div>

                <div className="scrollbar-slim overflow-y-auto px-5 py-5 sm:px-6">
                    {loading ? (
                        <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-ink-muted">
                            <Loader2 className="size-5 animate-spin text-brand" aria-hidden />
                            Loading access…
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {canManage && (
                                <section>
                                    <h3 className="text-sm font-bold text-ink">Invite collaborators</h3>
                                    <p className="mt-1 text-[13px] text-ink-muted">
                                        The link works only for the invited email and expires after 7 days.
                                    </p>
                                    <form onSubmit={invite} className="mt-3 flex flex-col gap-2 sm:flex-row">
                                        <label className="relative min-w-0 flex-1">
                                            <span className="sr-only">Email of the person to invite</span>
                                            <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
                                            <input
                                                ref={emailRef}
                                                type="email"
                                                required
                                                value={email}
                                                onChange={(event) => setEmail(event.target.value)}
                                                placeholder="name@example.com"
                                                className="h-10 w-full rounded border border-line-strong bg-surface pl-9 pr-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand-line"
                                            />
                                        </label>
                                        <select
                                            value={role}
                                            onChange={(event) => setRole(event.target.value as InviteRole)}
                                            aria-label="Role of the invited person"
                                            className="h-10 rounded border border-line-strong bg-surface px-3 text-sm text-ink outline-none focus:border-brand"
                                        >
                                            <option value="editor">Can edit</option>
                                            <option value="viewer">Can view</option>
                                        </select>
                                        <Button type="submit" loading={submitting} className="shrink-0">
                                            Send invitation
                                        </Button>
                                    </form>
                                    {MOCK_MODE && (
                                        <p className="mt-2 rounded bg-canvas-accent px-3 py-2 text-xs leading-relaxed text-ink-muted">
                                            Mock mode: copy the link, sign out, then sign in with the invited email to try accepting the project.
                                        </p>
                                    )}
                                </section>
                            )}

                            {error && (
                                <div role="alert" className="rounded-lg border border-danger-line bg-danger-soft px-3.5 py-3 text-[13px] font-medium text-danger-ink">
                                    {error}
                                </div>
                            )}

                            <section>
                                <div className="flex items-center justify-between">
                                    <h3 className="text-sm font-bold text-ink">People with access</h3>
                                    <span className="text-xs text-ink-subtle">{members.length} {members.length === 1 ? 'person' : 'people'}</span>
                                </div>
                                <div className="mt-2 divide-y divide-line rounded-lg border border-line">
                                    {members.map((member) => {
                                        const isOwner = member.role === "owner";
                                        return (
                                            <div key={member.id} className="flex items-center gap-3 px-3 py-3">
                                                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-soft-ink">
                                                    {getInitials(...member.name.split(" ").slice(0, 2))}
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-sm font-semibold text-ink">{member.name}</p>
                                                    <p className="truncate text-xs text-ink-muted">{member.email}</p>
                                                </div>
                                                {canManage && !isOwner ? (
                                                    <div className="flex items-center gap-1">
                                                        <select
                                                            value={member.role}
                                                            disabled={busyId === member.id}
                                                            onChange={(event) => void updateRole(member.id, event.target.value as InviteRole)}
                                                            aria-label={`Role of ${member.name}`}
                                                            className="h-8 max-w-40 rounded border border-line bg-surface px-2 text-xs text-ink outline-none focus:border-brand disabled:opacity-50"
                                                        >
                                                            <option value="editor">Can edit</option>
                                                            <option value="viewer">Can view</option>
                                                        </select>
                                                        <button
                                                            type="button"
                                                            disabled={busyId === member.id}
                                                            onClick={() => void removeMember(member)}
                                                            aria-label={`Remove ${member.name} from the project`}
                                                            title="Remove from the project"
                                                            className="grid size-8 cursor-pointer place-items-center rounded text-ink-subtle transition-colors hover:bg-danger-soft hover:text-danger-ink disabled:opacity-50"
                                                        >
                                                            {busyId === member.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span className="flex items-center gap-1 text-xs font-medium text-ink-muted">
                                                        {isOwner && <ShieldCheck className="size-3.5 text-brand" aria-hidden />}
                                                        {roleLabel[member.role]}
                                                    </span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>

                            {canManage && pendingInvitations.length > 0 && (
                                <section>
                                    <h3 className="text-sm font-bold text-ink">Waiting for acceptance</h3>
                                    <div className="mt-2 divide-y divide-line rounded-lg border border-line">
                                        {pendingInvitations.map((invitation) => (
                                            <div key={invitation.id} className="flex items-center gap-3 px-3 py-3">
                                                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-canvas-accent text-ink-subtle">
                                                    <UserRound className="size-4" aria-hidden />
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-sm font-medium text-ink">{invitation.email}</p>
                                                    <p className="text-xs text-ink-muted">{roleLabel[invitation.role]} · pending</p>
                                                </div>
                                                {invitation.inviteUrl && (
                                                    <button
                                                        type="button"
                                                        onClick={() => void copyInvitation(invitation)}
                                                        title="Copy the invite link"
                                                        aria-label={`Copy the invite link for ${invitation.email}`}
                                                        className="grid size-8 cursor-pointer place-items-center rounded text-ink-subtle transition-colors hover:bg-brand-soft hover:text-brand"
                                                    >
                                                        {copiedId === invitation.id ? <Check className="size-4" /> : <Copy className="size-4" />}
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    disabled={busyId === invitation.id}
                                                    onClick={() => void revokeInvitation(invitation)}
                                                    title="Revoke the invitation"
                                                    aria-label={`Revoke the invitation for ${invitation.email}`}
                                                    className="grid size-8 cursor-pointer place-items-center rounded text-ink-subtle transition-colors hover:bg-danger-soft hover:text-danger-ink disabled:opacity-50"
                                                >
                                                    {busyId === invitation.id ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            )}
                        </div>
                    )}
                </div>
            </div>
            {confirmDialog}
        </div>
    );
}
