import type { Metadata } from "next";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { ProfileShell } from "@/features/profile/components/ProfileShell";

export const metadata: Metadata = { title: "Profile", robots: { index: false, follow: false } };

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
    return <AuthGuard><ProfileShell>{children}</ProfileShell></AuthGuard>;
}
