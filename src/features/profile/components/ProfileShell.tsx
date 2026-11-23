"use client";

import { useState, type ReactNode } from "react";
import { AdminShell } from "@/features/admin/components/AdminShell";
import { ProjectViewTabs } from "@/features/projects/components/DashboardHeader";
import { UserShell } from "@/features/projects/components/UserShell";
import { useProjectCreation } from "@/features/projects/hooks/useProjectCreation";
import { canAccessAdmin } from "@/lib/permissions";
import { useAuthStore } from "@/stores/useAuthStore";
import { useT } from "@/lib/i18n";

/**
 * The profile opens in the frame its owner works in: administrators keep the
 * administration sidebar, everyone else the project sidebar of the dashboard.
 */
export function ProfileShell({ children }: { children: ReactNode }) {
    const role = useAuthStore((state) => state.user?.role);
    if (role && canAccessAdmin(role)) return <AdminShell>{children}</AdminShell>;
    return <ProjectsProfileShell>{children}</ProjectsProfileShell>;
}

function ProjectsProfileShell({ children }: { children: ReactNode }) {
    const { t } = useT();
    const [error, setError] = useState<string | null>(null);
    const { creating, creationStatus, createBlankProject, importProjectZip } = useProjectCreation(setError);

    return (
        <UserShell
            onCreateProject={() => void createBlankProject()}
            onImportZip={(file) => void importProjectZip(file)}
            creating={creating}
        >
            <div className="mb-5 lg:hidden">
                <ProjectViewTabs />
            </div>
            {creationStatus && (
                <p role="status" className="mb-4 rounded-lg border border-brand-line bg-brand-soft px-4 py-2.5 text-[13px] text-brand-soft-ink">
                    {t(creationStatus)}
                </p>
            )}
            {error && (
                <p role="alert" className="mb-4 rounded-lg border border-danger-line bg-danger-soft px-4 py-2.5 text-[13px] text-danger-ink">
                    {t(error)}
                </p>
            )}
            {children}
        </UserShell>
    );
}
