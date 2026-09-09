import type { Metadata } from "next";
import { AuthGuard } from "@/features/auth/components/AuthGuard";

export const metadata: Metadata = {
    title: "Projects",
    // Everything here is behind a login, so keep it out of the index.
    robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return <AuthGuard>{children}</AuthGuard>;
}
