import type { Metadata } from "next";
import { AuthGuard } from "@/features/auth/components/AuthGuard";

export const metadata: Metadata = { title: "Profile", robots: { index: false, follow: false } };

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
    return <AuthGuard>{children}</AuthGuard>;
}
