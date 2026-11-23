import type { ProjectRole } from "@/features/sharing/types/sharing.type";
import type { IUser } from "@/types/base.type";
import type { Conference } from '@/features/conferences/types/conference.type';
import { msg } from '@/lib/i18n';

export const projectPermissions = (role: ProjectRole) => ({
    canView: true,
    canEdit: role === "owner" || role === "editor",
    canManageFiles: role === "owner" || role === "editor",
    canManageSharing: role === "owner",
    canRenameOrDeleteProject: role === "owner",
});

export const canAccessAdmin = (role: "user" | "admin") => role === "admin";

/** Display names for the account role. Project and conference roles have their own wording. */
export const ACCOUNT_ROLE_LABELS: Record<IUser["role"], string> = {
    user: msg("User"),
    admin: msg("Admin"),
};

export const canCreateConference = (user: IUser | null | undefined): boolean =>
    user?.role === "admin";

export const canReviewConference = (conference: Conference, user: IUser | null | undefined): boolean =>
    user?.academicRole === 'advisor' && conference.reviewers.some(reviewer => reviewer.email.toLowerCase() === user.email.toLowerCase());
