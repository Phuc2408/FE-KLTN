import Link from "next/link";
import { ArrowLeft, Quote } from "lucide-react";
import { Logo } from "@/components/Logo";

const HIGHLIGHTS = [
    "Server-side compilation — no local TeX install",
    "Live document outline while you write",
    "Figures and multi-file projects built in",
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
            {/* Brand panel — desktop only */}
            <aside className="relative hidden overflow-hidden bg-gradient-to-br from-brand to-brand-hover p-12 lg:flex lg:flex-col lg:justify-between">
                <div
                    className="bg-grid pointer-events-none absolute inset-0 opacity-[0.18]"
                    aria-hidden
                />

                <Link href="/" className="relative flex items-center gap-2.5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/15 font-serif text-base font-bold text-white backdrop-blur-sm">
                        T
                    </span>
                    <span className="text-[15px] font-semibold tracking-tight text-white">
                        LaTeX Studio
                    </span>
                </Link>

                <div className="relative max-w-md">
                    <Quote className="size-8 text-white/30" aria-hidden />
                    <p className="mt-5 text-2xl font-semibold leading-snug tracking-tight text-white">
                        Focus on the writing. Let the server handle the typesetting.
                    </p>

                    <ul className="mt-8 space-y-3">
                        {HIGHLIGHTS.map((item) => (
                            <li key={item} className="flex items-center gap-3 text-sm text-white/85">
                                <span className="size-1.5 shrink-0 rounded-full bg-white/60" aria-hidden />
                                {item}
                            </li>
                        ))}
                    </ul>
                </div>

                <p className="relative text-xs text-white/50">
                    © {new Date().getFullYear()} LaTeX Studio
                </p>
            </aside>

            {/* Form panel */}
            <main
                id="main-content"
                tabIndex={-1}
                className="relative flex flex-col items-center justify-center bg-canvas px-5 py-10 outline-none sm:px-8"
            >
                <Link
                    href="/"
                    className="absolute left-5 top-6 inline-flex items-center gap-1.5 text-sm text-ink-subtle transition-colors hover:text-ink sm:left-8"
                >
                    <ArrowLeft className="size-4" aria-hidden />
                    Back
                </Link>

                <div className="w-full max-w-[400px] animate-fade-up">
                    <div className="mb-8 flex justify-center lg:hidden">
                        <Logo size="lg" />
                    </div>
                    {children}
                </div>
            </main>
        </div>
    );
}
