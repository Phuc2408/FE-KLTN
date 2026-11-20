import type { Metadata } from "next";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { ParticipantConferenceWorkspace } from "@/features/conferences/components/ConferenceWorkspace";

export const metadata: Metadata = { title: "Conferences", robots: { index: false, follow: false } };

export default function ConferencesLayout({ children }: { children: React.ReactNode }) {
    return <AuthGuard><ParticipantConferenceWorkspace>{children}</ParticipantConferenceWorkspace></AuthGuard>;
}
