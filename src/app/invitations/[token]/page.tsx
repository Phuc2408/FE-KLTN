"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CheckCircle2, Clock3, FileText, Loader2, LogIn, ShieldCheck, XCircle } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/Button";
import { sharingService } from "@/features/sharing";
import type { InvitationDetails } from "@/features/sharing";
import { clientApi } from "@/lib/api-instance";
import type { IUserProfileRes } from "@/types/user.type";

const messageFromError = (error: unknown) =>
    typeof error === "object" && error !== null && "message" in error
        ? String((error as { message: unknown }).message)
        : "Could not process the invitation.";

export default function InvitationPage() {
    const { token } = useParams<{ token: string }>();
    const router = useRouter();
    const [invitation, setInvitation] = useState<InvitationDetails | null>(null);
    const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [action, setAction] = useState<"accept" | "decline" | null>(null);
    const [result, setResult] = useState<"accepted" | "declined" | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        const load = async () => {
            setLoading(true);
            setError(null);
            try {
                const details = await sharingService.getInvitation(token);
                if (!active) return;
                setInvitation(details);
                setResult(details.status === "accepted" || details.status === "declined" ? details.status : null);

                const hasToken = Boolean(
                    window.localStorage.getItem("access_token") ||
                    window.sessionStorage.getItem("access_token")
                );
                if (hasToken) {
                    try {
                        const profile = await clientApi.get<void, IUserProfileRes>("/users/profile");
                        if (active) setSignedInEmail(profile.data?.email?.toLowerCase() ?? null);
                    } catch {
                        if (active) setSignedInEmail(null);
                    }
                }
            } catch (loadError) {
                if (active) setError(messageFromError(loadError));
            } finally {
                if (active) setLoading(false);
            }
        };
        void load();
        return () => { active = false; };
    }, [token]);

    const respond = async (nextAction: "accept" | "decline") => {
        setAction(nextAction);
        setError(null);
        try {
            const response = nextAction === "accept"
                ? await sharingService.acceptInvitation(token)
                : await sharingService.declineInvitation(token);
            setResult(response.status);
        } catch (responseError) {
            setError(messageFromError(responseError));
        } finally {
            setAction(null);
        }
    };

    const signInUrl = `/auth/login?next=${encodeURIComponent(`/invitations/${token}`)}`;
    const emailMatches = invitation && signedInEmail === invitation.email.toLowerCase();
    const actionable = invitation?.status === "pending" && !result;

    return (
        <main id="main-content" className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10">
            <div className="w-full max-w-lg">
                <div className="mb-5 flex justify-center">
                    <Link href="/" aria-label="LaTeX Studio home"><Logo /></Link>
                </div>

                <section className="overflow-hidden rounded-xl border border-line-strong bg-surface shadow-card">
                    <div className="border-b border-line bg-canvas-accent px-6 py-5">
                        <div className="flex items-center gap-3">
                            <span className="grid size-11 place-items-center rounded-lg bg-brand-soft text-brand">
                                <FileText className="size-5" aria-hidden />
                            </span>
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Collaboration invitation</p>
                                <h1 className="mt-0.5 text-lg font-bold text-ink">Join project</h1>
                            </div>
                        </div>
                    </div>

                    <div className="px-6 py-6">
                        {loading ? (
                            <div className="flex min-h-52 items-center justify-center gap-2 text-sm text-ink-muted">
                                <Loader2 className="size-5 animate-spin text-brand" aria-hidden />
                                Checking the invitation…
                            </div>
                        ) : invitation ? (
                            <div className="space-y-5">
                                <div>
                                    <p className="text-sm text-ink-muted">
                                        <strong className="text-ink">{invitation.inviterName}</strong> invited you to join
                                    </p>
                                    <p className="mt-2 text-xl font-bold text-ink">{invitation.projectTitle}</p>
                                    <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium">
                                        <span className="inline-flex items-center gap-1.5 rounded bg-brand-soft px-2.5 py-1.5 text-brand-soft-ink">
                                            <ShieldCheck className="size-3.5" aria-hidden />
                                            {invitation.role === "editor" ? "Can edit" : "Can view"}
                                        </span>
                                        <span className="inline-flex items-center gap-1.5 rounded bg-canvas-accent px-2.5 py-1.5 text-ink-muted">
                                            <Clock3 className="size-3.5" aria-hidden />
                                            Expires {new Date(invitation.expiresAt).toLocaleDateString("en-GB")}
                                        </span>
                                    </div>
                                </div>

                                {error && (
                                    <div role="alert" className="rounded-lg border border-danger-line bg-danger-soft px-3.5 py-3 text-[13px] font-medium text-danger-ink">
                                        {error}
                                    </div>
                                )}

                                {result ? (
                                    <div className="rounded-lg border border-brand-line bg-brand-soft p-4 text-center">
                                        {result === "accepted" ? (
                                            <CheckCircle2 className="mx-auto size-8 text-brand" aria-hidden />
                                        ) : (
                                            <XCircle className="mx-auto size-8 text-ink-muted" aria-hidden />
                                        )}
                                        <p className="mt-2 text-sm font-bold text-ink">
                                            {result === "accepted" ? "You joined the project" : "Invitation declined"}
                                        </p>
                                        {result === "accepted" && (
                                            <Button className="mt-4" onClick={() => router.push("/dashboard")}>Open dashboard</Button>
                                        )}
                                    </div>
                                ) : !actionable ? (
                                    <div className="rounded-lg border border-line bg-canvas-accent px-4 py-3 text-sm text-ink-muted">
                                        This invitation is <strong>{invitation.status}</strong> and can no longer be used.
                                    </div>
                                ) : !signedInEmail ? (
                                    <div className="rounded-lg border border-line bg-canvas-accent p-4">
                                        <p className="text-sm text-ink-muted">Sign in as <strong className="text-ink">{invitation.email}</strong> to respond.</p>
                                        <Link href={signInUrl} className="mt-3 inline-flex h-10 items-center gap-2 rounded bg-brand px-4 text-sm font-medium text-brand-ink hover:opacity-90">
                                            <LogIn className="size-4" aria-hidden /> Sign in
                                        </Link>
                                    </div>
                                ) : !emailMatches ? (
                                    <div className="rounded-lg border border-warn-line bg-warn-soft p-4 text-sm text-warn-ink">
                                        You are signed in as <strong>{signedInEmail}</strong>, but this invitation is for <strong>{invitation.email}</strong>.
                                        <button
                                            type="button"
                                            onClick={() => {
                                                localStorage.removeItem("access_token");
                                                localStorage.removeItem("refresh_token");
                                                sessionStorage.clear();
                                                window.location.href = signInUrl;
                                            }}
                                            className="mt-3 block cursor-pointer font-semibold underline"
                                        >
                                            Sign in with another account
                                        </button>
                                    </div>
                                ) : (
                                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                                        <Button variant="secondary" loading={action === "decline"} disabled={Boolean(action)} onClick={() => void respond("decline")}>
                                            Decline
                                        </Button>
                                        <Button loading={action === "accept"} disabled={Boolean(action)} onClick={() => void respond("accept")}>
                                            Accept and join
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="min-h-48 text-center">
                                <XCircle className="mx-auto size-9 text-danger-ink" aria-hidden />
                                <p className="mt-3 font-bold text-ink">Invitation not found</p>
                                <p className="mt-1 text-sm text-ink-muted">The link may be wrong or the invitation was revoked.</p>
                            </div>
                        )}
                    </div>
                </section>
            </div>
        </main>
    );
}
