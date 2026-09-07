"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { cn } from "@/lib/cn";

/**
 * The lab's page chrome: an 80px white bar with the mark on the left, a row of
 * medium-weight links in the middle and a solid primary action on the right.
 * Everything here points inside this app — the resemblance to the lab portal is
 * carried by the shape, not by cross-links.
 */
const NAV_ITEMS = [
    { label: "Overview", href: "/" },
    { label: "Editor", href: "/#features" },
    { label: "Research tools", href: "/#assistant" },
    { label: "How it works", href: "/#workflow" },
    { label: "My projects", href: "/dashboard" },
] as const;

interface SiteHeaderProps {
    /** Which nav entry is the current page, if any. */
    current?: string;
}

export const SiteHeader = ({ current }: SiteHeaderProps) => {
    const [menuOpen, setMenuOpen] = useState(false);

    return (
        <header className="sticky top-0 z-[var(--z-header)] border-b border-chrome-line bg-chrome">
            <nav
                aria-label="Main"
                className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-6 px-6 md:px-12"
            >
                <Link href="/" aria-label="LaTeX Studio — FTISU Research Lab">
                    <Logo size="lg" />
                </Link>

                <div className="hidden items-center gap-6 text-sm font-medium md:flex">
                    {NAV_ITEMS.map(({ label, href }) => (
                        <NavLink
                            key={label}
                            label={label}
                            href={href}
                            active={label === current}
                        />
                    ))}
                </div>

                <div className="flex items-center gap-4">
                    <Link
                        href="/auth/login"
                        className="hidden text-sm font-medium text-chrome-ink transition-colors hover:text-brand sm:inline-flex"
                    >
                        Sign in
                    </Link>
                    <Link
                        href="/auth/register"
                        className="hidden rounded bg-brand px-4 py-2 text-sm font-medium text-brand-ink transition-opacity hover:opacity-90 sm:inline-flex"
                    >
                        Get started
                    </Link>

                    <button
                        type="button"
                        onClick={() => setMenuOpen((open) => !open)}
                        aria-expanded={menuOpen}
                        aria-controls="site-menu"
                        aria-label={menuOpen ? "Close menu" : "Open menu"}
                        className="inline-flex cursor-pointer items-center justify-center rounded p-2 text-chrome-ink transition-colors hover:bg-canvas-accent md:hidden"
                    >
                        {menuOpen ? (
                            <X className="size-6" aria-hidden />
                        ) : (
                            <Menu className="size-6" aria-hidden />
                        )}
                    </button>
                </div>
            </nav>

            {menuOpen && (
                <div
                    id="site-menu"
                    className="animate-fade-in border-t border-chrome-line bg-chrome md:hidden"
                >
                    <div className="mx-auto flex w-full max-w-7xl flex-col px-6 py-3 text-sm md:px-12">
                        {NAV_ITEMS.map(({ label, href }) => (
                            <NavLink
                                key={label}
                                label={label}
                                href={href}
                                active={label === current}
                                stacked
                                onNavigate={() => setMenuOpen(false)}
                            />
                        ))}

                        <div className="mt-3 flex gap-3 border-t border-chrome-line pt-4 sm:hidden">
                            <Link
                                href="/auth/login"
                                className="flex-1 rounded border border-line-strong px-4 py-2.5 text-center font-medium text-ink transition-colors hover:border-brand"
                            >
                                Sign in
                            </Link>
                            <Link
                                href="/auth/register"
                                className="flex-1 rounded bg-brand px-4 py-2.5 text-center font-medium text-brand-ink transition-opacity hover:opacity-90"
                            >
                                Get started
                            </Link>
                        </div>
                    </div>
                </div>
            )}
        </header>
    );
};

function NavLink({
    label,
    href,
    active,
    stacked = false,
    onNavigate,
}: {
    label: string;
    href: string;
    active: boolean;
    stacked?: boolean;
    onNavigate?: () => void;
}) {
    // The current section is bold primary over a 2px underline; the rest stay
    // slate until hover.
    return (
        <Link
            href={href}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            className={cn(
                "transition-colors duration-200 hover:text-brand",
                stacked && "py-2.5",
                active
                    ? stacked
                        ? "font-bold text-brand"
                        : "border-b-2 border-brand pb-1 font-bold text-brand"
                    : "text-chrome-ink"
            )}
        >
            {label}
        </Link>
    );
}
