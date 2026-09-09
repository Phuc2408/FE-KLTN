import Link from "next/link";
import { cn } from "@/lib/cn";
import {
    ArrowRight,
    BookMarked,
    Bot,
    ClipboardCheck,
    Cloud,
    FileSearch,
    FileText,
    ListTree,
    Play,
    Zap,
} from "lucide-react";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";

/* Structured data: tells a crawler what this page is and who publishes it,
   which is what earns the richer result for a named tool like this. */
const JSON_LD = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "LaTeX Studio",
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "LaTeX editor",
    operatingSystem: "Web browser",
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    inLanguage: "en",
    offers: { "@type": "Offer", price: "0", priceCurrency: "VND" },
    publisher: {
        "@type": "ResearchOrganization",
        name: "FTISU Research Lab",
        parentOrganization: {
            "@type": "CollegeOrUniversity",
            name: "University of Information Technology",
        },
    },
    featureList: [
        "Server-side LaTeX compilation",
        "Live document outline",
        "Continuous autosave",
        "Multi-file projects",
        "Draft review, plagiarism and reference checks",
    ],
};

const FEATURES = [
    {
        icon: Zap,
        title: "Server-side compilation",
        body: "Press build and the PDF refreshes beside your source. No local TeX Live, no missing packages, no four-gigabyte install.",
    },
    {
        icon: ListTree,
        title: "Live document outline",
        body: "Sections and subsections are parsed as you type, so a hundred-page thesis stays navigable from the first draft to the defence.",
    },
    {
        icon: Cloud,
        title: "Continuous autosave",
        body: "Source is written back to the server as you type. Close the tab mid-sentence and pick the paragraph up on another machine.",
    },
    {
        icon: FileText,
        title: "Multi-file projects",
        body: "Chapters, figures and bibliography files are first class, so a full dissertation stays organised end to end.",
    },
] as const;

const ASSISTANT_MODULES = [
    {
        icon: ClipboardCheck,
        title: "Three paper reviewers",
        body: "A structured review of novelty, method and presentation before the manuscript reaches a real committee.",
    },
    {
        icon: Bot,
        title: "AI-generated text",
        body: "Flags passages that read as machine-written, with the span highlighted in the source.",
    },
    {
        icon: FileSearch,
        title: "Plagiarism and guidelines",
        body: "Similarity checks alongside the faculty formatting rules, reported section by section.",
    },
    {
        icon: BookMarked,
        title: "Reference checking",
        body: "Citations are matched against the bibliography, so nothing is cited without an entry or listed without a mention.",
    },
] as const;

const WORKFLOW = [
    {
        step: "01",
        title: "Create a project",
        body: "Start from a blank article or bring an existing .tex file together with its figures and bibliography.",
    },
    {
        step: "02",
        title: "Write and analyse",
        body: "Edit with a live outline, drop in images, and run the research assistant over the draft whenever you want a second opinion.",
    },
    {
        step: "03",
        title: "Compile and submit",
        body: "Build on the server and download the finished PDF, ready for the supervisor or the conference portal.",
    },
] as const;

const SAMPLE_TEX = [
    { text: "\\documentclass{article}", tone: "keyword" },
    { text: "\\usepackage{graphicx}", tone: "keyword" },
    { text: "", tone: "plain" },
    { text: "\\title{On Compiling TeX in the Browser}", tone: "brand" },
    { text: "\\author{FTISU Research Lab}", tone: "brand" },
    { text: "", tone: "plain" },
    { text: "\\begin{document}", tone: "keyword" },
    { text: "\\maketitle", tone: "brand" },
    { text: "", tone: "plain" },
    { text: "\\section{Introduction}", tone: "brand" },
    { text: "Typesetting should not require a", tone: "plain" },
    { text: "local toolchain.", tone: "plain" },
    { text: "", tone: "plain" },
    { text: "\\end{document}", tone: "keyword" },
] as const;

const TONE_CLASS = {
    keyword: "text-brand",
    brand: "text-ink",
    plain: "text-ink-muted",
} as const;

export default function Home() {
    return (
        <div className="flex min-h-dvh flex-col">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
            />

            <SiteHeader current="Overview" />

            <main id="main-content" tabIndex={-1} className="flex-grow outline-none">
                {/* Hero — the lab page-opening band: tinted surface, a two-column
                    grid inside the shared container, heading in primary. */}
                <section className="border-b border-line bg-canvas-accent py-14 md:py-20">
                    {/* Side by side only from xl: below that the mock's two panes fall
                        under ~290px and the LaTeX tokens start breaking mid-word. */}
                    <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-10 px-6 md:px-12 xl:grid-cols-2 xl:items-center">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">FTISU Research Lab · Writing tools</p>

                            <h1 className="font-display font-bold tracking-tight mt-3 text-4xl text-brand md:text-5xl">
                                LaTeX Studio
                            </h1>

                            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-muted">
                                A browser-based editor for the papers, reports and theses written at
                                the lab. Write on the left, compile on the server, read the finished
                                document on the right — nothing to install.
                            </p>

                            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                                <Link
                                    href="/auth/register"
                                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-brand px-6 py-3 text-sm font-semibold text-brand-ink transition-opacity hover:opacity-90"
                                >
                                    Start writing
                                    <ArrowRight className="size-4" aria-hidden />
                                </Link>
                                <Link
                                    href="/auth/login"
                                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-6 py-3 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
                                >
                                    Sign in to your projects
                                </Link>
                            </div>
                        </div>

                        {/* Product shot */}
                        <div className="overflow-hidden rounded-xl border border-line-strong bg-surface shadow-sm">
                            <div className="flex items-center gap-3 border-b border-line bg-canvas-accent px-4 py-3">
                                <span className="flex gap-1.5" aria-hidden>
                                    <span className="size-2.5 rounded-full bg-line-strong" />
                                    <span className="size-2.5 rounded-full bg-line-strong" />
                                    <span className="size-2.5 rounded-full bg-line-strong" />
                                </span>
                                <span className="mx-auto flex items-center gap-2 rounded border border-line bg-surface px-3 py-1 text-xs font-medium text-ink-muted">
                                    <FileText className="size-3 text-brand" aria-hidden />
                                    main.tex
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded bg-brand px-2.5 py-1 text-[11px] font-medium text-brand-ink">
                                    <Play className="size-3" fill="currentColor" aria-hidden />
                                    Compile
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2">
                                <div className="min-w-0 border-b border-line p-5 font-mono text-[12px] leading-6 sm:border-b-0 sm:border-r">
                                    {SAMPLE_TEX.map((line, index) => (
                                        <div key={index} className="flex min-w-0 gap-3">
                                            <span className="w-4 shrink-0 select-none text-right text-ink-subtle/60">
                                                {index + 1}
                                            </span>
                                            <span className={cn("min-w-0 break-words", TONE_CLASS[line.tone])}>
                                                {line.text || " "}
                                            </span>
                                        </div>
                                    ))}
                                </div>

                                <div className="min-w-0 bg-viewer p-5">
                                    <div className="mx-auto flex h-full w-full max-w-[260px] flex-col items-center bg-white px-6 py-8 text-center shadow-sm">
                                        <p className="font-serif text-[15px] font-semibold leading-snug text-black">
                                            On Compiling TeX in the Browser
                                        </p>
                                        <p className="mt-2 font-serif text-[10px] text-neutral-600">
                                            FTISU Research Lab
                                        </p>
                                        <p className="mt-6 self-start font-serif text-[11px] font-bold text-black">
                                            1 Introduction
                                        </p>
                                        <div className="mt-2 w-full space-y-1.5" aria-hidden>
                                            <span className="block h-1.5 w-full bg-neutral-200" />
                                            <span className="block h-1.5 w-[92%] bg-neutral-200" />
                                            <span className="block h-1.5 w-[97%] bg-neutral-200" />
                                            <span className="block h-1.5 w-[64%] bg-neutral-200" />
                                        </div>
                                        <div className="mt-4 w-full space-y-1.5" aria-hidden>
                                            <span className="block h-1.5 w-full bg-neutral-200" />
                                            <span className="block h-1.5 w-[78%] bg-neutral-200" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* The editor */}
                <section id="editor" className="py-16 md:py-20">
                    <div className="mx-auto w-full max-w-7xl px-6 md:px-12">
                        <div className="mb-10 max-w-3xl border-b border-line-strong pb-6">
                            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">The editor</p>
                            <h2 className="font-display font-bold tracking-tight mt-2 text-3xl text-ink md:text-4xl">
                                Everything a long document needs
                            </h2>
                            <p className="mt-3 text-lg leading-relaxed text-ink-muted">
                                Purpose-built for the kind of writing that runs to a hundred pages
                                and three hundred references.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                            {FEATURES.map(({ icon: Icon, title, body }) => (
                                <article
                                    key={title}
                                    className="rounded-xl border border-line-strong bg-surface p-6 shadow-sm transition-shadow hover:shadow-md"
                                >
                                    <span className="inline-flex size-10 items-center justify-center rounded-lg bg-brand-soft text-brand-soft-ink">
                                        <Icon className="size-5" aria-hidden />
                                    </span>
                                    <h3 className="mt-4 text-lg font-semibold text-ink">{title}</h3>
                                    <p className="mt-2 leading-relaxed text-ink-muted">{body}</p>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Research assistant */}
                <section id="research-tools" className="border-y border-line bg-canvas-accent py-16 md:py-20">
                    <div className="mx-auto w-full max-w-7xl px-6 md:px-12">
                        <div className="mb-10 max-w-3xl">
                            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Research assistant</p>
                            <h2 className="font-display font-bold tracking-tight mt-2 text-3xl text-ink md:text-4xl">
                                A review pass before the committee gets one
                            </h2>
                            <p className="mt-3 text-lg leading-relaxed text-ink-muted">
                                The assistant reads the compiled draft and reports back per section,
                                the way a supervisor would.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
                            {ASSISTANT_MODULES.map(({ icon: Icon, title, body }) => (
                                <article
                                    key={title}
                                    className="flex flex-col rounded-xl border border-line-strong bg-surface p-6 shadow-sm transition-shadow hover:shadow-md"
                                >
                                    <Icon className="size-6 text-brand" aria-hidden />
                                    <h3 className="mt-4 text-base font-semibold text-ink">
                                        {title}
                                    </h3>
                                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                                        {body}
                                    </p>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Workflow */}
                <section id="how-it-works" className="py-16 md:py-20">
                    <div className="mx-auto w-full max-w-7xl px-6 md:px-12">
                        <div className="mb-10 max-w-3xl">
                            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">How it works</p>
                            <h2 className="font-display font-bold tracking-tight mt-2 text-3xl text-ink md:text-4xl">
                                From an empty file to a submitted PDF
                            </h2>
                        </div>

                        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
                            {WORKFLOW.map(({ step, title, body }) => (
                                <div key={step} className="border-t-2 border-brand pt-5">
                                    <span className="font-mono text-sm font-semibold text-brand">
                                        {step}
                                    </span>
                                    <h3 className="mt-2 text-lg font-semibold text-ink">{title}</h3>
                                    <p className="mt-2 leading-relaxed text-ink-muted">{body}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Closing band — flat, full-bleed and in primary, the way the lab
                    site opens its contact page. */}
                <section className="relative overflow-hidden bg-brand py-16 md:py-20">
                    <div
                        className="pointer-events-none absolute inset-0 opacity-30"
                        style={{
                            backgroundImage:
                                "radial-gradient(circle at 80% 20%, #4f54b4 0%, transparent 45%)",
                        }}
                        aria-hidden
                    />

                    <div className="mx-auto w-full max-w-7xl px-6 md:px-12 relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                        <div className="max-w-2xl">
                            <h2 className="font-display font-bold tracking-tight text-3xl text-white md:text-4xl">
                                Your next paper starts here
                            </h2>
                            <p className="mt-3 text-lg leading-relaxed text-white/80">
                                Create an account with your lab address and open the first document
                                in under a minute.
                            </p>
                        </div>

                        <Link
                            href="/auth/register"
                            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-brand transition-opacity hover:opacity-90"
                        >
                            Create an account
                            <ArrowRight className="size-4" aria-hidden />
                        </Link>
                    </div>
                </section>
            </main>

            <SiteFooter />
        </div>
    );
}
