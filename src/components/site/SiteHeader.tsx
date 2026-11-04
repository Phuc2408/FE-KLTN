"use client";

import { useEffect, useState, useSyncExternalStore, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Menu, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { cn } from "@/lib/cn";
import { hasSession as browserHasSession } from "@/lib/auth/session";

/**
 * The lab's page chrome: an 80px white bar with the mark on the left, a row of
 * medium-weight links in the middle and a solid primary action on the right.
 * Everything here points inside this app — the resemblance to the lab portal is
 * carried by the shape, not by cross-links.
 */
const NAV_ITEMS = [
    { label: "Overview", href: "/", prefetch: undefined },
    { label: "Editor", href: "/#editor", prefetch: undefined },
    { label: "Research tools", href: "/#research-tools", prefetch: undefined },
    { label: "How it works", href: "/#how-it-works", prefetch: undefined },
] as const;

/** Landing sections the hash links point at, in document order. */
const SECTION_LABELS: ReadonlyArray<readonly [string, string]> = [
    ["editor", "Editor"],
    ["research-tools", "Research tools"],
    ["how-it-works", "How it works"],
];

/** Clears the 80px sticky bar the same way `scroll-mt-24` does. */
const HEADER_OFFSET = 96;

/**
 * Browsers stop scrolling on a physical pixel, so at a fractional display scale
 * a section scrolled to the header line can land just below it (96.26 at 150%).
 * An exact comparison would then highlight the previous entry.
 */
const SCROLL_SNAP_TOLERANCE = 2;

/** Longest a clicked entry stays highlighted if nothing reports the glide's end. */
const GLIDE_TIMEOUT_MS = 1500;

/** The glide has finished, or the reader has taken over the scrolling. */
const GLIDE_END_EVENTS = ["scrollend", "wheel", "touchstart", "keydown"] as const;

const SESSION_EVENTS = ["storage", "focus", "auth-session-change"] as const;

const subscribeToSession = (onChange: () => void) => {
    SESSION_EVENTS.forEach((type) => window.addEventListener(type, onChange));
    return () => {
        SESSION_EVENTS.forEach((type) => window.removeEventListener(type, onChange));
    };
};

/** The server cannot see the session, so the first paint reserves the actions' space. */
const getServerSession = () => null;

/**
 * Next ignores a link to the URL already in the address bar, so clicking the
 * same entry again after scrolling away, or Overview on "/", would do nothing.
 */
const scrollIfAlreadyAtUrl = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.currentTarget.href !== window.location.href) {
        return;
    }

    event.preventDefault();
    const target = document.getElementById(window.location.hash.slice(1));

    // Waits a frame so a closing mobile menu has already given its height back,
    // otherwise the scroll would land short by the height of the panel.
    requestAnimationFrame(() => {
        if (target) {
            target.scrollIntoView();
        } else {
            window.scrollTo({ top: 0 });
        }
    });
};

interface SiteHeaderProps {
    /** Fallback for routes that are not the landing page. */
    current?: string;
}

export const SiteHeader = ({ current }: SiteHeaderProps) => {
    const [menuOpen, setMenuOpen] = useState(false);
    const pathname = usePathname();
    const [section, setSection] = useState<string | null>(null);
    // Each page group mounts its own header, so reading the session during render
    // is what stops the sign-in actions blinking out on every route change.
    const hasSession = useSyncExternalStore<boolean | null>(
        subscribeToSession,
        browserHasSession,
        getServerSession
    );
    // The entry just clicked (`id` is null for Overview). It holds the highlight
    // during the glide, which would otherwise light up every section it passes.
    const [pinned, setPinned] = useState<{ id: string | null } | null>(null);

    useEffect(() => {
        if (!pinned) {
            return;
        }

        // Waits a frame so the scroll listener has read the final position first.
        const release = () => {
            requestAnimationFrame(() => {
                setPinned((latest) => (latest === pinned ? null : latest));
            });
        };

        const fallback = window.setTimeout(release, GLIDE_TIMEOUT_MS);
        GLIDE_END_EVENTS.forEach((type) => window.addEventListener(type, release, { passive: true }));

        return () => {
            window.clearTimeout(fallback);
            GLIDE_END_EVENTS.forEach((type) => window.removeEventListener(type, release));
        };
    }, [pinned]);

    // The underline has to follow where the reader actually is: the hash links
    // scroll within one page, so a fixed `current` would leave it stuck on
    // Overview no matter which entry was clicked.
    useEffect(() => {
        // No reset needed off the landing page: `activeLabel` only reads this
        // when the pathname is "/", and the effect recomputes on the way back.
        if (pathname !== "/") {
            return;
        }

        let frame = 0;

        const update = () => {
            frame = 0;

            // The last section is followed only by the closing band and the
            // footer, so the page runs out of scroll before its top can reach
            // the header line — without this it could never light up.
            const atBottom =
                window.innerHeight + window.scrollY >=
                document.documentElement.scrollHeight - 4;

            if (atBottom) {
                setSection(SECTION_LABELS[SECTION_LABELS.length - 1][0]);
                return;
            }

            let reached: string | null = null;
            for (const [id] of SECTION_LABELS) {
                const element = document.getElementById(id);
                if (element && element.getBoundingClientRect().top <= HEADER_OFFSET + SCROLL_SNAP_TOLERANCE) {
                    reached = id;
                }
            }
            setSection(reached);
        };

        const onScroll = () => {
            frame = frame || requestAnimationFrame(update);
        };

        // Scheduled rather than called inline: reading layout and setting state
        // in the effect body would cascade an extra render on mount.
        frame = requestAnimationFrame(update);
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);

        return () => {
            if (frame) {
                cancelAnimationFrame(frame);
            }
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
        };
    }, [pathname]);

    const activeSection = pinned ? pinned.id : section;
    const activeLabel =
        pathname === "/"
            ? SECTION_LABELS.find(([id]) => id === activeSection)?.[1] ?? "Overview"
            : pathname.startsWith("/dashboard") || pathname.startsWith("/editor")
                ? "My projects"
                : current ?? null;

    const followLink = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
        // Modified clicks are left alone so they can still open a new tab.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return;
        }

        setMenuOpen(false);
        if (pathname === "/") {
            setPinned({ id: href.split("#")[1] ?? null });
        }
        scrollIfAlreadyAtUrl(event);
    };

    return (
        <header className="sticky top-0 z-[var(--z-header)] border-b border-chrome-line bg-chrome">
            <nav
                aria-label="Main"
                className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-6 px-6 md:px-12"
            >
                <Link
                    href="/"
                    aria-label="LaTeX Studio — FTISU Research Lab"
                    onClick={(event) => followLink(event, "/")}
                >
                    <Logo size="lg" />
                </Link>

                {/* Measured: logo lockup + 5 links + the two actions need ~985px, so the
                    row opens at lg and collapses into the panel below that. */}
                <div className="hidden items-center gap-6 text-sm font-medium lg:flex">
                    {NAV_ITEMS.map(({ label, href, prefetch }) => (
                        <NavLink
                            key={label}
                            label={label}
                            href={href}
                            prefetch={prefetch}
                            active={label === activeLabel}
                            onClick={(event) => followLink(event, href)}
                        />
                    ))}
                </div>

                <div className="flex items-center gap-4">
                    {hasSession === true ? (
                        <Link
                            href="/dashboard"
                            className="hidden items-center gap-2 rounded bg-brand px-4 py-2 text-sm font-medium text-brand-ink transition-opacity hover:opacity-90 sm:inline-flex"
                        >
                            <LayoutDashboard className="size-4" aria-hidden />
                            Dashboard
                        </Link>
                    ) : hasSession === false ? (
                        <>
                            <Link
                                href="/auth/login"
                                scroll={false}
                                className="hidden text-sm font-medium text-chrome-ink transition-colors hover:text-brand sm:inline-flex"
                            >
                                Sign in
                            </Link>
                            <Link
                                href="/auth/register"
                                scroll={false}
                                className="hidden rounded bg-brand px-4 py-2 text-sm font-medium text-brand-ink transition-opacity hover:opacity-90 sm:inline-flex"
                            >
                                Get started
                            </Link>
                        </>
                    ) : (
                        <span className="hidden h-9 w-[178px] sm:block" aria-hidden />
                    )}

                    <button
                        type="button"
                        onClick={() => setMenuOpen((open) => !open)}
                        aria-expanded={menuOpen}
                        aria-controls="site-menu"
                        aria-label={menuOpen ? "Close menu" : "Open menu"}
                        className="inline-flex cursor-pointer items-center justify-center rounded p-2 text-chrome-ink transition-colors hover:bg-canvas-accent lg:hidden"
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
                    className="animate-fade-in border-t border-chrome-line bg-chrome lg:hidden"
                >
                    <div className="mx-auto flex w-full max-w-7xl flex-col px-6 py-3 text-sm md:px-12">
                        {NAV_ITEMS.map(({ label, href, prefetch }) => (
                            <NavLink
                                key={label}
                                label={label}
                                href={href}
                                prefetch={prefetch}
                                active={label === activeLabel}
                                stacked
                                onClick={(event) => followLink(event, href)}
                            />
                        ))}

                        <div className="mt-3 flex gap-3 border-t border-chrome-line pt-4 sm:hidden">
                            {hasSession ? (
                                <Link
                                    href="/dashboard"
                                    onClick={() => setMenuOpen(false)}
                                    className="inline-flex flex-1 items-center justify-center gap-2 rounded bg-brand px-4 py-2.5 text-center font-medium text-brand-ink transition-opacity hover:opacity-90"
                                >
                                    <LayoutDashboard className="size-4" aria-hidden />
                                    Dashboard
                                </Link>
                            ) : hasSession === false ? (
                                <>
                                    <Link
                                        href="/auth/login"
                                        scroll={false}
                                        onClick={() => setMenuOpen(false)}
                                        className="flex-1 rounded border border-line-strong px-4 py-2.5 text-center font-medium text-ink transition-colors hover:border-brand"
                                    >
                                        Sign in
                                    </Link>
                                    <Link
                                        href="/auth/register"
                                        scroll={false}
                                        onClick={() => setMenuOpen(false)}
                                        className="flex-1 rounded bg-brand px-4 py-2.5 text-center font-medium text-brand-ink transition-opacity hover:opacity-90"
                                    >
                                        Get started
                                    </Link>
                                </>
                            ) : null}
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
    prefetch,
    stacked = false,
    onClick,
}: {
    label: string;
    href: string;
    active: boolean;
    prefetch?: boolean;
    stacked?: boolean;
    onClick: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
    // The current section is bold primary over a 2px underline; the rest stay
    // slate until hover. In the row, every entry keeps the underline's box and
    // reserves its bold width with a hidden copy of the label, so moving the
    // highlight only changes colours and never shifts the text.
    return (
        <Link
            href={href}
            prefetch={prefetch}
            aria-current={active ? "page" : undefined}
            onClick={onClick}
            data-label={label}
            className={cn(
                "whitespace-nowrap transition-colors duration-200 hover:text-brand",
                active ? "font-bold text-brand" : "text-chrome-ink",
                stacked
                    ? "py-2.5"
                    : "inline-flex flex-col items-center border-y-2 border-t-transparent py-1 after:invisible after:h-0 after:overflow-hidden after:font-bold after:content-[attr(data-label)]",
                !stacked && (active ? "border-b-brand" : "border-b-transparent")
            )}
        >
            {label}
        </Link>
    );
}
