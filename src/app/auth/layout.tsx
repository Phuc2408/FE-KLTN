import { CheckCircle2 } from "lucide-react";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";

const HIGHLIGHTS = [
    "Server-side compilation — no local TeX install",
    "Live document outline while you write",
    "Figures, chapters and bibliographies built in",
    "Review, plagiarism and reference checks on the draft",
];

/**
 * Sign-in and registration sit inside the ordinary lab page frame — same nav,
 * same footer, same tinted band — rather than on a standalone marketing split
 * screen. Arriving here from ftisu.vn should feel like turning a page.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-dvh flex-col">
            <SiteHeader />

            <main
                id="main-content"
                tabIndex={-1}
                className="flex flex-grow items-center bg-canvas-accent py-12 outline-none md:py-16"
            >
                <div className="mx-auto w-full max-w-7xl px-6 md:px-12 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_minmax(0,440px)] lg:items-start lg:gap-16">
                    <div className="hidden lg:block">
                        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">FTISU Research Lab</p>

                        <h2 className="font-display font-bold tracking-tight mt-3 text-4xl text-brand">
                            LaTeX Studio accounts
                        </h2>

                        <p className="mt-4 max-w-xl text-lg leading-relaxed text-ink-muted">
                            One account covers every project you write in the lab — drafts,
                            seminar reports and the thesis itself.
                        </p>

                        <ul className="mt-8 space-y-3">
                            {HIGHLIGHTS.map((item) => (
                                <li key={item} className="flex items-start gap-3 text-ink-muted">
                                    <CheckCircle2
                                        className="mt-0.5 size-5 shrink-0 text-brand"
                                        aria-hidden
                                    />
                                    {item}
                                </li>
                            ))}
                        </ul>

                        <p className="mt-10 max-w-xl border-l-2 border-brand-line pl-4 text-sm leading-relaxed text-ink-subtle">
                            Trouble signing in? Ask the lab administrator to reset the account.
                        </p>
                    </div>

                    <div className="mx-auto w-full max-w-[440px] lg:mx-0 lg:max-w-none">{children}</div>
                </div>
            </main>

            <SiteFooter />
        </div>
    );
}
