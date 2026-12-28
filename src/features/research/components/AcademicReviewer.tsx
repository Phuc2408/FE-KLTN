'use client';

import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import {
    Check,
    ChevronLeft,
    ChevronRight,
    CornerUpLeft,
    Eye,
    GraduationCap,
    Highlighter,
    LayoutList,
    Loader2,
    PenLine,
    RefreshCw,
    ShieldCheck,
    Square,
    TriangleAlert,
    WandSparkles,
    X,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAcademicMarksStore, type AcademicViewMode } from '@/stores/useAcademicMarksStore';
import type { AcademicReview } from '../hooks/useAcademicReview';
import { AcademicItem, AcademicOption } from '../types/academic.type';
import { warningLabel } from '../utils/academicWarnings';
import { EmptyPanel, ErrorBanner } from './ResearchPanelUi';
import { msg, useT } from '@/lib/i18n';

type Filter = 'open' | 'accepted' | 'dismissed';

const VIEW_MODES: Array<{ id: AcademicViewMode; label: string; icon: typeof LayoutList; hint: string }> = [
    { id: 'cards', label: msg("Cards"), icon: LayoutList, hint: msg("Each suggestion is a card in this panel") },
    { id: 'inline', label: msg("Inline"), icon: PenLine, hint: msg("Suggestions appear in the editor, like Track Changes") },
];

/** The original with removed words struck through, or the suggestion with added words highlighted. */
function DiffText({ option, side }: { option: AcademicOption; side: 'original' | 'suggestion' }) {
    const hidden = side === 'original' ? 'ins' : 'del';
    const marked = side === 'original' ? 'del' : 'ins';
    const parts = option.diff.filter(([op]) => op !== hidden);
    return (
        <>
            {parts.map(([op, text], index) => (
                <span key={index}>
                    {index > 0 && ' '}
                    {op === marked ? (
                        side === 'original' ? (
                            <del className="rounded bg-danger-soft px-0.5 text-danger-ink decoration-danger-ink/70">{text}</del>
                        ) : (
                            <ins className="rounded bg-accent-soft px-0.5 text-accent-soft-ink no-underline">{text}</ins>
                        )
                    ) : (
                        text
                    )}
                </span>
            ))}
        </>
    );
}

function PriorityBadge({ item }: { item: AcademicItem }) {
    const { t } = useT();
    const strong = item.flagged === true;
    return (
        <span
            className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                strong ? 'bg-warn-soft text-warn-ink' : 'bg-surface-muted text-ink-subtle',
            )}
            title={item.pRevise === null ? undefined : t("Estimated need for revision: {value}%", { value: Math.round(item.pRevise * 100) })}
        >
            {strong ? t("Not academic enough") : t("Could read better")}
        </span>
    );
}

function LineButton({ item, onReveal }: { item: AcademicItem; onReveal: (key: string) => void }) {
    const { t } = useT();
    return (
        <button
            type="button"
            onClick={() => onReveal(item.key)}
            className="cursor-pointer rounded-md font-mono text-[10.5px] font-medium text-brand hover:underline"
            title={t("Select this sentence in the editor")}
        >{t("line {line}", { line: item.line })}</button>
    );
}

/** Lets a click anywhere on a card find its sentence; its buttons, and selecting text to copy, keep their own meaning. */
const revealOnClick = (reveal: () => void) => (event: MouseEvent<HTMLElement>) => {
    const selection = window.getSelection();
    // The sentence selected in the editor by the previous card does not count.
    const isSelecting = Boolean(selection?.toString()) && event.currentTarget.contains(selection!.anchorNode);
    if ((event.target as Element).closest('button') || isSelecting) return;
    reveal();
};

function SuggestionCard({ item, review, active }: { item: AcademicItem; review: AcademicReview; active: boolean }) {
    const { t } = useT();
    const option = item.options[item.current];
    const onReveal = review.reveal;

    if (item.state === 'accepted') {
        return (
            <li onClick={revealOnClick(() => onReveal(item.key))} className="flex cursor-pointer items-start gap-2.5 p-3 hover:bg-surface-muted">
                <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-ink">{t("Applied to the paper ·")}{" "}<LineButton item={item} onReveal={onReveal} />
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-muted">{item.applied}</p>
                    {item.note && <p className="mt-1 text-[11px] text-danger-ink">{t(item.note)}</p>}
                </div>
                <button
                    type="button"
                    onClick={() => review.undo(item.key)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-line px-2 py-1 text-[10.5px] font-medium text-ink-muted hover:bg-surface-muted"
                >
                    <CornerUpLeft className="size-3" aria-hidden />{t("Undo")}</button>
            </li>
        );
    }

    if (item.state === 'dismissed') {
        return (
            <li onClick={revealOnClick(() => onReveal(item.key))} className="flex cursor-pointer items-center gap-2.5 p-3 hover:bg-surface-muted">
                <X className="size-4 shrink-0 text-ink-subtle" aria-hidden />
                <p className="min-w-0 flex-1 truncate text-[11.5px] text-ink-subtle">
                    <LineButton item={item} onReveal={onReveal} /> · {item.original}
                </p>
                <button
                    type="button"
                    onClick={() => review.restore(item.key)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-line px-2 py-1 text-[10.5px] font-medium text-ink-muted hover:bg-surface-muted"
                >
                    <Eye className="size-3" aria-hidden />{t("Restore")}</button>
            </li>
        );
    }

    const canRegenerate = item.options.length < review.maxOptions;
    return (
        <li
            id={`academic-card-${item.key}`}
            onClick={revealOnClick(() => onReveal(item.key))}
            className={cn('scroll-mt-2 cursor-pointer p-3.5 transition-colors', active && 'bg-brand-soft/40 shadow-[inset_3px_0_0_var(--brand)]')}
            aria-label={t("Suggestion for line {line}", { line: item.line })}
            aria-current={active || undefined}
        >
            <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                    <LineButton item={item} onReveal={onReveal} />
                    <PriorityBadge item={item} />
                </div>
                {item.options.length > 1 && (
                    <div className="flex shrink-0 items-center gap-0.5 text-[10.5px] text-ink-subtle">
                        <button
                            type="button"
                            aria-label={t("Previous suggestion")}
                            disabled={item.current === 0}
                            onClick={() => review.select(item.key, item.current - 1)}
                            className="cursor-pointer rounded p-0.5 hover:bg-surface-muted disabled:cursor-default disabled:opacity-40"
                        >
                            <ChevronLeft className="size-3.5" aria-hidden />
                        </button>
                        <span className="tabular-nums">
                            {item.current + 1}/{item.options.length}
                        </span>
                        <button
                            type="button"
                            aria-label={t("Next suggestion")}
                            disabled={item.current === item.options.length - 1}
                            onClick={() => review.select(item.key, item.current + 1)}
                            className="cursor-pointer rounded p-0.5 hover:bg-surface-muted disabled:cursor-default disabled:opacity-40"
                        >
                            <ChevronRight className="size-3.5" aria-hidden />
                        </button>
                    </div>
                )}
            </div>

            <button
                type="button"
                onClick={() => onReveal(item.key)}
                className="mt-2 block w-full cursor-pointer rounded-lg border-l-2 border-warn bg-surface-muted px-3 py-2 text-left hover:bg-warn-soft"
                title={t("Select this sentence in the editor")}
            >
                <span className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-ink-subtle">{t("Original")}<span className="font-normal normal-case tracking-normal text-brand">{t("show in the paper ↗")}</span>
                </span>
                <span className="mt-0.5 block text-[12px] leading-relaxed text-ink-muted">
                    {option ? <DiffText option={option} side="original" /> : item.original}
                </span>
            </button>

            {option ? (
                <div className="mt-2 rounded-lg border border-line bg-canvas-accent px-3 py-2">
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-ink-subtle">{t("Suggestion")}</span>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-ink" aria-live="polite">
                        <DiffText option={option} side="suggestion" />
                    </p>
                    {option.warnings.length > 0 && (
                        <ul className="mt-2 space-y-1">
                            {option.warnings.map((warning) => (
                                <li key={warning} className="flex items-start gap-1.5 text-[10.5px] text-warn-ink">
                                    <TriangleAlert className="mt-px size-3 shrink-0" aria-hidden />
                                    {t(warningLabel(warning))}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            ) : (
                <p className="mt-2 rounded-lg border border-dashed border-line px-3 py-2 text-[11.5px] leading-relaxed text-ink-muted">{t("This sentence may not be academic enough, but the model has no rewrite that keeps your meaning yet. Ask for a suggestion or edit it yourself.")}</p>
            )}

            {item.note && <p className="mt-2 text-[11px] leading-relaxed text-danger-ink">{t(item.note)}</p>}

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {option && (
                    <button
                        type="button"
                        onClick={() => review.accept(item.key)}
                        disabled={item.regenerating}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-brand px-2.5 py-1.5 text-[11px] font-semibold text-brand-ink hover:bg-brand-hover disabled:cursor-default disabled:opacity-50"
                    >
                        <Check className="size-3.5" aria-hidden />{t("Accept")}</button>
                )}
                <button
                    type="button"
                    onClick={() => void review.regenerate(item.key)}
                    disabled={item.regenerating || !canRegenerate}
                    title={canRegenerate ? t("Get another suggestion for this sentence") : t("This sentence has the most suggestions allowed")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-[11px] font-medium text-ink hover:bg-surface-muted disabled:cursor-default disabled:opacity-50"
                >
                    {item.regenerating ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    ) : option ? (
                        <RefreshCw className="size-3.5" aria-hidden />
                    ) : (
                        <WandSparkles className="size-3.5" aria-hidden />
                    )}
                    {item.regenerating ? t("Generating…") : option ? t("Another suggestion") : t("Get a suggestion")}
                </button>
                <button
                    type="button"
                    onClick={() => review.dismiss(item.key)}
                    disabled={item.regenerating}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium text-ink-subtle hover:bg-surface-muted hover:text-ink disabled:cursor-default disabled:opacity-50"
                >
                    <X className="size-3.5" aria-hidden />{t("Skip")}</button>
            </div>
        </li>
    );
}

/** An open sentence in the inline view: the suggestion is in the editor, this row only finds it there. */
function InlineRow({ item, review, active }: { item: AcademicItem; review: AcademicReview; active: boolean }) {
    const { t } = useT();
    const option = item.options[item.current];
    return (
        <li
            id={`academic-card-${item.key}`}
            className={cn('scroll-mt-2 transition-colors', active && 'bg-brand-soft/40 shadow-[inset_3px_0_0_var(--brand)]')}
            aria-current={active || undefined}
        >
            <button
                type="button"
                onClick={() => review.reveal(item.key)}
                className="flex w-full cursor-pointer items-start gap-2.5 px-3.5 py-2.5 text-left hover:bg-surface-muted"
                title={t("Go to this sentence in the paper")}
            >
                <span className="mt-px shrink-0 font-mono text-[10.5px] font-medium text-brand">{t("line {line}", { line: item.line })}</span>
                <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[11.5px] leading-relaxed text-ink-muted">{item.original}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        <PriorityBadge item={item} />
                        {!option && <span className="text-[10px] text-ink-subtle">{t("no suggestion yet")}</span>}
                        {item.options.length > 1 && (
                            <span className="text-[10px] tabular-nums text-ink-subtle">{t("suggestion {current}/{total}", { current: item.current + 1, total: item.options.length })}</span>
                        )}
                        {option && option.warnings.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-warn-ink">
                                <TriangleAlert className="size-3" aria-hidden />{t("read carefully")}</span>
                        )}
                        {item.regenerating && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-ink-subtle">
                                <Loader2 className="size-3 animate-spin" aria-hidden />{t("generating")}</span>
                        )}
                    </span>
                </span>
            </button>
            {item.note && <p className="px-3.5 pb-2.5 text-[11px] leading-relaxed text-danger-ink">{t(item.note)}</p>}
        </li>
    );
}

export default function AcademicReviewer({ review }: { review: AcademicReview }) {
    const { t, rich } = useT();
    const [chosen, setChosen] = useState<{ filter: Filter; at: number }>({ filter: 'open', at: 0 });
    const { state } = review;
    const activeKey = useAcademicMarksStore((store) => store.activeKey);
    const picked = useAcademicMarksStore((store) => store.picked);
    const highlightVisible = useAcademicMarksStore((store) => store.visible);
    const setHighlightVisible = useAcademicMarksStore((store) => store.setVisible);
    const mode = useAcademicMarksStore((store) => store.mode);
    const setMode = useAcademicMarksStore((store) => store.setMode);
    const inline = mode === 'inline';

    // A click on a highlighted sentence in the editor shows the open suggestions and scrolls to its card.
    const filter: Filter = picked && picked.nonce > chosen.at ? 'open' : chosen.filter;
    const setFilter = (next: Filter) => setChosen({ filter: next, at: picked?.nonce ?? 0 });
    useEffect(() => {
        if (!picked) return;
        const frame = window.requestAnimationFrame(() => {
            document.getElementById(`academic-card-${picked.key}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        });
        return () => window.cancelAnimationFrame(frame);
    }, [picked]);

    const counts = useMemo(() => ({
        open: state.items.filter((item) => item.state === 'open').length,
        accepted: state.items.filter((item) => item.state === 'accepted').length,
        dismissed: state.items.filter((item) => item.state === 'dismissed').length,
    }), [state.items]);
    const visible = state.items.filter((item) => item.state === filter);
    const running = state.status === 'running';
    const progress = state.total ? Math.min(100, Math.round((100 * state.done) / state.total)) : 0;

    // Inline view: step through the open sentences in the editor.
    const open = state.items.filter((item) => item.state === 'open');
    const position = open.findIndex((item) => item.key === activeKey);
    const step = (by: number) => {
        if (!open.length) return;
        const next = position < 0 ? (by > 0 ? 0 : open.length - 1) : (position + by + open.length) % open.length;
        review.reveal(open[next].key);
    };

    return (
        <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-soft" aria-label={t("Academic reviewer")}>
            <div className="border-b border-line px-3.5 py-3">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                            <GraduationCap className="size-4 text-brand" aria-hidden />{t("Academic style")}</h3>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-ink-subtle">{t("Finds sentences that are unclear, wordy or informal and suggests rewrites that keep your meaning. Grammar is left to the Grammar reviewer.")}</p>
                    </div>
                    {running ? (
                        <button
                            type="button"
                            onClick={review.cancel}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong px-2.5 py-1.5 text-[11px] font-medium text-ink hover:bg-surface-muted"
                        >
                            <Square className="size-3" aria-hidden />{t("Stop")}</button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => void review.run()}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-2.5 py-1.5 text-[11px] font-semibold text-brand-ink hover:bg-brand-hover"
                        >
                            <WandSparkles className="size-3.5" aria-hidden />
                            {state.status === 'idle' ? t("Analyze") : t("Analyze again")}
                        </button>
                    )}
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-[10.5px] text-ink-subtle">
                    <ShieldCheck className="size-3.5 shrink-0 text-brand" aria-hidden />{t("The paper changes only when you choose Accept, and every change can be undone.")}</p>
                <div className="mt-2 flex items-center gap-2">
                    <span className="text-[10.5px] text-ink-subtle">{t("View")}</span>
                    <div role="radiogroup" aria-label={t("Suggestion view")} className="inline-flex rounded-lg border border-line bg-surface-muted p-0.5">
                        {VIEW_MODES.map(({ id, label, icon: Icon, hint }) => (
                            <button
                                key={id}
                                type="button"
                                role="radio"
                                aria-checked={mode === id}
                                title={t(hint)}
                                onClick={() => setMode(id)}
                                className={cn(
                                    'inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-medium transition-colors',
                                    mode === id ? 'bg-surface text-ink shadow-soft' : 'text-ink-muted hover:text-ink',
                                )}
                            >
                                <Icon className="size-3.5" aria-hidden />
                                {t(label)}
                            </button>
                        ))}
                    </div>
                </div>
                {inline && (
                    <p className="mt-2 rounded-lg bg-surface-muted px-2.5 py-1.5 text-[10.5px] leading-relaxed text-ink-muted">
                        {rich("Suggestions appear right in the paper: <del>red, struck-through words</del> are removed, <ins>green words</ins> are added. Each sentence ends with <b>✓ Accept</b>, <b>↻ Another</b> and <b>✕</b> (skip).", {
                            del: (chunk) => <del className="rounded bg-danger-soft px-0.5 text-danger-ink">{chunk}</del>,
                            ins: (chunk) => <ins className="rounded bg-accent-soft px-0.5 text-accent-soft-ink no-underline">{chunk}</ins>,
                            b: (chunk) => <b className="font-semibold text-ink">{chunk}</b>,
                        })}</p>
                )}
                {!inline && state.items.length > 0 && (
                    <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-lg bg-warn-soft px-2.5 py-1.5 text-[10.5px] text-warn-ink">
                        <input
                            type="checkbox"
                            checked={highlightVisible}
                            onChange={(event) => setHighlightVisible(event.target.checked)}
                            className="size-3.5 cursor-pointer accent-[var(--brand)]"
                        />
                        <Highlighter className="size-3.5 shrink-0" aria-hidden />
                        <span>{t("Highlight the sentences to review in the paper. Click a highlighted sentence to open its suggestion.")}</span>
                    </label>
                )}
            </div>

            {running && (
                <div className="border-b border-line px-3.5 py-2.5" role="status" aria-live="polite">
                    <div className="flex items-center justify-between text-[11px] text-ink-muted">
                        <span className="inline-flex items-center gap-1.5">
                            <Loader2 className="size-3.5 animate-spin" aria-hidden />
                            {state.total ? `Read ${state.done}/${state.total} sentences` : t("Preparing the paper…")}
                        </span>
                        <span>{t("{itemsCount} to review", { itemsCount: state.items.length })}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                        <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${progress}%` }} />
                    </div>
                </div>
            )}

            <ErrorBanner message={state.error} />

            {review.isStale && (
                <div className="flex items-center gap-1.5 border-b border-warn-line bg-warn-soft px-3.5 py-1.5 text-[10.5px] text-warn-ink">
                    <TriangleAlert className="size-3.5 shrink-0" aria-hidden />{t("The file changed after the analysis; positions and suggestions may be out of date.")}</div>
            )}

            {state.status === 'idle' && (
                <EmptyPanel
                    icon={GraduationCap}
                    title={t("No style review yet")}
                    description={t("Choose Analyze to find the sentences in the open file that are not academic enough, then go through each suggestion: accept it, ask for another or skip it.")}
                />
            )}

            {state.items.length > 0 && (
                <div className="flex gap-1 border-b border-line px-3 py-2" role="tablist" aria-label={t("Filter suggestions")}>
                    {([['open', t("To review")], ['accepted', t("Applied")], ['dismissed', t("Dismissed")]] as const).map(([id, label]) => (
                        <button
                            key={id}
                            type="button"
                            role="tab"
                            aria-selected={filter === id}
                            onClick={() => setFilter(id)}
                            className={cn(
                                'cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition-colors',
                                filter === id ? 'bg-brand-soft text-brand-soft-ink' : 'text-ink-muted hover:bg-surface-muted',
                            )}
                        >
                            {label} <span className="tabular-nums opacity-70">{counts[id]}</span>
                        </button>
                    ))}
                </div>
            )}

            {state.status === 'complete' && state.items.length === 0 && (
                <EmptyPanel
                    icon={Check}
                    title={t("Nothing to revise")}
                    description={t("Read {total} sentences; the model found none that needs an academic style revision.", { total: state.total })}
                />
            )}

            {state.items.length > 0 && visible.length === 0 && (
                <p className="px-3.5 py-6 text-center text-[11.5px] text-ink-subtle">
                    {filter === 'open'
                        ? running ? t("Looking for more sentences to review…") : t("You have handled every suggestion.")
                        : t("Nothing here yet.")}
                </p>
            )}

            {inline && filter === 'open' && open.length > 0 && (
                <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
                    <button
                        type="button"
                        onClick={() => step(-1)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line px-2 py-1 text-[11px] font-medium text-ink hover:bg-surface-muted"
                    >
                        <ChevronLeft className="size-3.5" aria-hidden />{t("Previous sentence")}</button>
                    <span className="text-[11px] tabular-nums text-ink-subtle" aria-live="polite">
                        {position >= 0 ? `Sentence ${position + 1}/${open.length}` : t("{openCount} to review", { openCount: open.length })}
                    </span>
                    <button
                        type="button"
                        onClick={() => step(1)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line px-2 py-1 text-[11px] font-medium text-ink hover:bg-surface-muted"
                    >{t("Next sentence")}<ChevronRight className="size-3.5" aria-hidden />
                    </button>
                </div>
            )}

            {visible.length > 0 && (
                <ul className="divide-y divide-line">
                    {visible.map((item) => (inline && item.state === 'open' ? (
                        <InlineRow key={item.key} item={item} review={review} active={item.key === activeKey} />
                    ) : (
                        <SuggestionCard key={item.key} item={item} review={review} active={item.key === activeKey} />
                    )))}
                </ul>
            )}
        </section>
    );
}
