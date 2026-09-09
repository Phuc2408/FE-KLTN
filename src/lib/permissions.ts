import type { ProjectRole } from "@/features/sharing/types/sharing.type";

export const projectPermissions = (role: ProjectRole) => ({
    canView: true,
    canEdit: role === "owner" || role === "editor",
    canManageFiles: role === "owner" || role === "editor",
    canManageSharing: role === "owner",
    canRenameOrDeleteProject: role === "owner",
});

export const canAccessAdmin = (role: "user" | "admin") => role === "admin";
