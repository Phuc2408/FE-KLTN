import type { Metadata } from "next";
import ResetPasswordForm from "@/features/auth/components/ResetPasswordForm";
import { msg } from "@/lib/i18n";

export const metadata: Metadata = { title: msg("Reset password"), robots: { index: false } };

export default async function ResetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    return <ResetPasswordForm token={token} />;
}
