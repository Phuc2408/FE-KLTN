import Link from "next/link";
import {
  ArrowRight,
  Cloud,
  FileText,
  Github,
  Play,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/Logo";

const FEATURES = [
  {
    icon: Zap,
    title: "Compile in seconds",
    body: "Hit build and the PDF refreshes beside your source. No local TeX Live, no missing packages, no 4 GB install.",
  },
  {
    icon: FileText,
    title: "Structure at a glance",
    body: "Sections and subsections are parsed as you type into a live outline, so long documents stay navigable.",
  },
  {
    icon: Cloud,
    title: "Everything autosaves",
    body: "Your source is written back to the server as you type. Close the tab mid-sentence and pick it up anywhere.",
  },
  {
    icon: Users,
    title: "Built for thesis work",
    body: "Figures, assets and multi-file projects are first-class, so a full dissertation stays organised end to end.",
  },
];

const SAMPLE_TEX = [
  { text: "\\documentclass{article}", tone: "keyword" },
  { text: "\\usepackage{graphicx}", tone: "keyword" },
  { text: "", tone: "plain" },
  { text: "\\title{On Compiling TeX in the Browser}", tone: "brand" },
  { text: "\\author{Your Name}", tone: "brand" },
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
      <header className="sticky top-0 z-[var(--z-sticky)] border-b border-line bg-canvas/80 backdrop-blur-md">
        <nav className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
          <Logo />

          <div className="hidden items-center gap-8 text-sm text-ink-muted md:flex">
            <a href="#features" className="transition-colors hover:text-ink">
              Features
            </a>
            <a href="#workflow" className="transition-colors hover:text-ink">
              How it works
            </a>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/auth/login"
              className="hidden rounded-lg px-3.5 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink sm:block"
            >
              Sign in
            </Link>
            <Link
              href="/auth/register"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-medium text-brand-ink shadow-soft transition-all hover:bg-brand-hover active:scale-[0.985]"
            >
              Get started
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            className="bg-grid pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,black,transparent)]"
            aria-hidden
          />

          <div className="relative mx-auto w-full max-w-6xl px-5 pb-16 pt-16 sm:px-8 sm:pb-24 sm:pt-24">
            <div className="mx-auto max-w-3xl text-center">
              <span className="inline-flex animate-fade-in items-center gap-2 rounded-full border border-brand-line bg-brand-soft px-3 py-1 text-xs font-medium text-brand-soft-ink">
                <Sparkles className="size-3.5" aria-hidden />
                LaTeX without the local install
              </span>

              <h1 className="mt-6 animate-fade-up text-4xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-6xl">
                Write LaTeX.
                <br />
                <span className="bg-gradient-to-r from-brand to-brand-hover bg-clip-text text-transparent">
                  See the PDF instantly.
                </span>
              </h1>

              <p className="mx-auto mt-6 max-w-xl animate-fade-up text-base leading-relaxed text-ink-muted sm:text-lg">
                A browser-based editor for papers, reports and theses. Type on the left,
                compile on the server, read the finished document on the right.
              </p>

              <div className="mt-9 flex animate-fade-up flex-col items-center justify-center gap-3 sm:flex-row">
                <Link
                  href="/auth/register"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-7 text-sm font-semibold text-brand-ink shadow-card transition-all hover:bg-brand-hover active:scale-[0.985] sm:w-auto"
                >
                  Start writing free
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/auth/login"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-7 text-sm font-semibold text-ink transition-all hover:border-ink-subtle hover:bg-surface-muted sm:w-auto"
                >
                  I already have an account
                </Link>
              </div>
            </div>

            {/* Product shot */}
            <div className="mx-auto mt-16 max-w-5xl animate-fade-up">
              <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
                {/* Window chrome */}
                <div className="flex items-center gap-3 border-b border-line bg-surface-muted px-4 py-3">
                  <div className="flex gap-1.5" aria-hidden>
                    <span className="size-3 rounded-full bg-[#ff5f57]" />
                    <span className="size-3 rounded-full bg-[#febc2e]" />
                    <span className="size-3 rounded-full bg-[#28c840]" />
                  </div>
                  <span className="mx-auto flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-1 text-xs text-ink-muted">
                    <FileText className="size-3 text-brand" aria-hidden />
                    main.tex
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-brand px-2.5 py-1 text-[11px] font-medium text-brand-ink">
                    <Play className="size-3" fill="currentColor" aria-hidden />
                    Compile
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2">
                  {/* Source pane */}
                  <div className="border-b border-line p-5 font-mono text-[12.5px] leading-6 md:border-b-0 md:border-r">
                    {SAMPLE_TEX.map((line, index) => (
                      <div key={index} className="flex gap-4">
                        <span className="w-5 shrink-0 select-none text-right text-ink-subtle/60">
                          {index + 1}
                        </span>
                        <span className={TONE_CLASS[line.tone]}>
                          {line.text || " "}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Rendered pane */}
                  <div className="bg-viewer p-5">
                    <div className="mx-auto flex h-full max-w-[280px] flex-col items-center rounded-sm bg-white px-7 py-8 text-center shadow-lg">
                      <p className="font-serif text-[15px] font-semibold leading-snug text-black">
                        On Compiling TeX in the Browser
                      </p>
                      <p className="mt-2 font-serif text-[10px] text-neutral-600">
                        Your Name
                      </p>
                      <p className="mt-6 self-start font-serif text-[11px] font-bold text-black">
                        1 Introduction
                      </p>
                      <div className="mt-2 w-full space-y-1.5" aria-hidden>
                        <span className="block h-1.5 w-full rounded-full bg-neutral-200" />
                        <span className="block h-1.5 w-[92%] rounded-full bg-neutral-200" />
                        <span className="block h-1.5 w-[97%] rounded-full bg-neutral-200" />
                        <span className="block h-1.5 w-[64%] rounded-full bg-neutral-200" />
                      </div>
                      <div className="mt-4 w-full space-y-1.5" aria-hidden>
                        <span className="block h-1.5 w-full rounded-full bg-neutral-200" />
                        <span className="block h-1.5 w-[78%] rounded-full bg-neutral-200" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="border-t border-line bg-canvas-accent py-20 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                Everything a long document needs
              </h2>
              <p className="mt-4 text-base leading-relaxed text-ink-muted">
                Purpose-built for the kind of writing that runs to a hundred pages and
                three hundred references.
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <div
                  key={title}
                  className="group rounded-2xl border border-line bg-surface p-6 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-line hover:shadow-card"
                >
                  <span className="inline-flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand-soft-ink transition-transform duration-200 group-hover:scale-105">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section id="workflow" className="py-20 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="grid gap-10 md:grid-cols-3">
              {[
                {
                  step: "01",
                  title: "Create a project",
                  body: "Start from a blank article or bring an existing .tex file and its figures.",
                },
                {
                  step: "02",
                  title: "Write and upload",
                  body: "Edit the source with a live outline. Drop in images and they are wired into the preamble for you.",
                },
                {
                  step: "03",
                  title: "Compile and export",
                  body: "Build on the server and download the finished PDF whenever you are ready.",
                },
              ].map(({ step, title, body }) => (
                <div key={step} className="relative">
                  <span className="font-mono text-sm font-semibold text-brand">{step}</span>
                  <h3 className="mt-3 text-lg font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="px-5 pb-20 sm:px-8 sm:pb-24">
          <div className="relative mx-auto w-full max-w-6xl overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-brand-hover px-8 py-16 text-center shadow-pop">
            <div
              className="bg-grid pointer-events-none absolute inset-0 opacity-[0.15]"
              aria-hidden
            />
            <div className="relative">
              <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Your next paper starts here
              </h2>
              <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-white/80">
                Create an account and open your first document in under a minute.
              </p>
              <Link
                href="/auth/register"
                className="mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-7 text-sm font-semibold text-brand shadow-card transition-transform hover:scale-[1.02] active:scale-[0.99]"
              >
                Create free account
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        {/* Three equal-weight columns (1fr auto 1fr) so the middle line sits on
            the true centre. `justify-between` would instead split the leftover
            space evenly, pushing the text off-centre because the logo and the
            icon have very different widths. */}
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-4 px-5 py-8 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:px-8">
          <Logo size="sm" className="sm:justify-self-start" />

          <p className="text-center text-xs text-ink-subtle sm:justify-self-center">
            © {new Date().getFullYear()} LaTeX Studio · Graduation thesis project
          </p>

          <a
            href="https://github.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-ink-subtle transition-colors hover:text-ink sm:justify-self-end"
            aria-label="GitHub"
          >
            <Github className="size-4" aria-hidden />
          </a>
        </div>
      </footer>
    </div>
  );
}
