import type { Metadata } from "next";
import LoginForm from "@/features/auth/components/LoginForm";
import { GuestGuard } from "@/features/auth/components/GuestGuard";

export const metadata: Metadata = {
    title: "Sign in",
    alternates: { canonical: "/auth/login" },
};

export default function LoginPage() {
    return <GuestGuard><LoginForm /></GuestGuard>;
}
