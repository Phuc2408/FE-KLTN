import type { Metadata } from "next";
import ForgotPasswordForm from "@/features/auth/components/ForgotPasswordForm";
import { msg } from "@/lib/i18n";

export const metadata: Metadata = { title: msg("Forgot password"), robots: { index: false } };

export default function ForgotPasswordPage() {
    return <ForgotPasswordForm />;
}
