import type { Metadata } from "next";
import { AuthGuard } from "@/features/auth/components/AuthGuard";

export const metadata: Metadata = { title: "Hội nghị", robots: { index: false, follow: false } };

export default function ConferencesLayout({ children }: { children: React.ReactNode }) {
    return <AuthGuard>{children}</AuthGuard>;
}
