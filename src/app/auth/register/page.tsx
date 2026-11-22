import type { Metadata } from "next";
import RegisterForm from "@/features/auth/components/RegisterForm";
import { GuestGuard } from "@/features/auth/components/GuestGuard";
import { msg } from "@/lib/i18n";

export const metadata: Metadata = {
    title: msg("Create an account"),
    alternates: { canonical: "/auth/register" },
};

export default function RegisterPage() {
    return <GuestGuard><RegisterForm /></GuestGuard>;
}
