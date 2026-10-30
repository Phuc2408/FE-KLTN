import type { ProjectRole } from "@/features/sharing/types/sharing.type";
import type { IUser } from "@/types/base.type";

export const projectPermissions = (role: ProjectRole) => ({
    canView: true,
    canEdit: role === "owner" || role === "editor",
    canManageFiles: role === "owner" || role === "editor",
    canManageSharing: role === "owner",
    canRenameOrDeleteProject: role === "owner",
});

export const canAccessAdmin = (role: "user" | "admin") => role === "admin";

export const canCreateConference = (user: IUser | null | undefined): boolean =>
    user?.role === "admin" || user?.academicRole === "advisor";
