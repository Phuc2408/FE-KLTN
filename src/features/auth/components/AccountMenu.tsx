"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Globe, KeyRound, LogOut, ShieldCheck, User as UserIcon } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { getInitials } from "@/lib/format";
import { ACCOUNT_ROLE_LABELS } from "@/lib/permissions";
import { useAuthStore } from "@/stores/useAuthStore";
import type { IUser } from "@/types/base.type";
import { useSignOut } from "../hooks/useSignOut";
import { PASSWORD_SECTION_HREF, revealPasswordSection } from "../utils/passwordSection";
import { useT } from "@/lib/i18n";

/**
 * The signed-in account in a page header: avatar, name and role, opening a
 * menu to the profile, password and sign-out. Shared by the dashboard and the
 * conference pages so they look and behave the same.
 */
export function AccountMenu({
    user: givenUser,
    onSignOut,
}: {
    /** Defaults to the signed-in account in the auth store. */
    user?: IUser;
    /** Defaults to ending the session and going to sign-in. */
    onSignOut?: () => void;
}) {
    const { t } = useT();
    const storedUser = useAuthStore((state) => state.user);
    const user = givenUser ?? storedUser;
    const signOut = useSignOut();
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const handlePointerDown = (event: MouseEvent) => {
            if (!menuRef.current?.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setIsOpen(false);
            }
        };

        document.addEventListener("mousedown", handlePointerDown);
        document.addEventListener("keydown", handleEscape);
        return () => {
            document.removeEventListener("mousedown", handlePointerDown);
            document.removeEventListener("keydown", handleEscape);
        };
    }, [isOpen]);

    const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ");

    return (
        <div className="relative" ref={menuRef}>
            <button
                type="button"
                onClick={() => setIsOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                className="flex cursor-pointer items-center gap-2 rounded-full p-1 pr-2 transition-colors hover:bg-canvas-accent"
            >
                <span className="grid size-9 place-items-center rounded-full bg-brand-soft text-[13px] font-semibold text-brand-soft-ink">
                    {getInitials(user?.first_name, user?.last_name)}
                </span>
                <span className="hidden max-w-44 text-left leading-tight sm:block">
                    <span className="block truncate text-[13px] font-medium text-ink">
                        {fullName || t("Account")}
                    </span>
                    {user && (
                        <span className="block truncate text-[11px] text-ink-muted">
                            {t(ACCOUNT_ROLE_LABELS[user.role])}
                        </span>
                    )}
                </span>
            </button>

            {isOpen && (
                <div
                    role="menu"
                    className="absolute right-0 top-full z-[var(--z-dropdown)] mt-2 w-60 animate-fade-in overflow-hidden rounded-xl border border-line-strong bg-surface-raised shadow-pop"
                >
                    <div className="border-b border-line px-4 py-3">
                        <p className="truncate text-sm font-semibold text-ink">{fullName || t("Signed in")}</p>
                        <p className="truncate text-xs text-ink-muted">{user?.email || "—"}</p>
                    </div>

                    <div className="p-1.5">
                        {user?.role === "admin" && (
                            <Link
                                href="/admin"
                                role="menuitem"
                                className="flex w-full cursor-pointer items-center gap-2.5 rounded px-3 py-2 text-[13px] font-medium text-ink-muted transition-colors hover:bg-canvas-accent hover:text-brand"
                            >
                                <ShieldCheck className="size-4" aria-hidden />{t("Administration")}</Link>
                        )}
                        <Link
                            href="/profile"
                            role="menuitem"
                            onClick={() => setIsOpen(false)}
                            className="flex w-full cursor-pointer items-center gap-2.5 rounded px-3 py-2 text-[13px] font-medium text-ink-muted transition-colors hover:bg-canvas-accent hover:text-brand"
                        >
                            <UserIcon className="size-4" aria-hidden />{t("Profile")}</Link>
                        {/* Changing a password one remembers happens on the profile; the email reset is for
                            a forgotten one, linked from that form and from sign-in. */}
                        <Link
                            href={PASSWORD_SECTION_HREF}
                            role="menuitem"
                            onClick={(event) => {
                                setIsOpen(false);
                                // Already on the profile: open the card here rather than reloading the page.
                                if (window.location.pathname === "/profile" && revealPasswordSection()) event.preventDefault();
                            }}
                            className="flex w-full cursor-pointer items-center gap-2.5 rounded px-3 py-2 text-[13px] font-medium text-ink-muted transition-colors hover:bg-canvas-accent hover:text-brand"
                        >
                            <KeyRound className="size-4" aria-hidden />{t("Change password")}</Link>
                    </div>

                    {/* The interface language, switched in place: the menu stays open to show the change. */}
                    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5">
                        <span className="flex items-center gap-2.5 text-[13px] font-medium text-ink-muted">
                            <Globe className="size-4" aria-hidden />{t("Language")}
                        </span>
                        <LanguageSwitcher />
                    </div>

                    <div className="border-t border-line p-1.5">
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => void (onSignOut ?? signOut)()}
                            className="flex w-full cursor-pointer items-center gap-2.5 rounded px-3 py-2 text-[13px] font-medium text-danger-ink transition-colors hover:bg-danger-soft"
                        >
                            <LogOut className="size-4" aria-hidden />{t("Sign out")}</button>
                    </div>
                </div>
            )}
        </div>
    );
}
