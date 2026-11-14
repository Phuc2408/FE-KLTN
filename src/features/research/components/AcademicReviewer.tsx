'use client';

import { useEffect, useMemo, useState } from 'react';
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

type Filter = 'open' | 'accepted' | 'dismissed';

const VIEW_MODES: Array<{ id: AcademicViewMode; label: string; icon: typeof LayoutList; hint: string }> = [
    { id: 'cards', label: 'Thẻ gợi ý', icon: LayoutList, hint: 'Mỗi gợi ý là một thẻ trong panel này' },
    { id: 'inline', label: 'Sửa trong bài', icon: PenLine, hint: 'Gợi ý hiện ngay trong editor, như Track Changes' },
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
    const strong = item.flagged === true;
    return (
        <span
            className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                strong ? 'bg-warn-soft text-warn-ink' : 'bg-surface-muted text-ink-subtle',
            )}
            title={item.pRevise === null ? undefined : `Mức cần sửa ước lượng: ${Math.round(item.pRevise * 100)}%`}
        >
            {strong ? 'Chưa đủ học thuật' : 'Có thể viết tốt hơn'}
        </span>
    );
}

function LineButton({ item, onReveal }: { item: AcademicItem; onReveal: (key: string) => void }) {
    return (
        <button
            type="button"
            onClick={() => onReveal(item.key)}
            className="cursor-pointer rounded-md font-mono text-[10.5px] font-medium text-brand hover:underline"
            title="Bôi chọn câu này trong editor"
        >
            dòng {item.line}
        </button>
    );
}

function SuggestionCard({ item, review, active }: { item: AcademicItem; review: AcademicReview; active: boolean }) {
    const option = item.options[item.current];
    const onReveal = review.reveal;

    if (item.state === 'accepted') {
        return (
            <li className="flex items-start gap-2.5 p-3">
                <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-ink">
                        Đã áp dụng vào bài · <LineButton item={item} onReveal={onReveal} />
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-muted">{item.applied}</p>
                    {item.note && <p className="mt-1 text-[11px] text-danger-ink">{item.note}</p>}
                </div>
                <button
                    type="button"
                    onClick={() => review.undo(item.key)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-line px-2 py-1 text-[10.5px] font-medium text-ink-muted hover:bg-surface-muted"
                >
                    <CornerUpLeft className="size-3" aria-hidden />
                    Hoàn tác
                </button>
            </li>
        );
    }

    if (item.state === 'dismissed') {
        return (
            <li className="flex items-center gap-2.5 p-3">
                <X className="size-4 shrink-0 text-ink-subtle" aria-hidden />
                <p className="min-w-0 flex-1 truncate text-[11.5px] text-ink-subtle">
                    <LineButton item={item} onReveal={onReveal} /> · {item.original}
                </p>
                <button
                    type="button"
                    onClick={() => review.restore(item.key)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-line px-2 py-1 text-[10.5px] font-medium text-ink-muted hover:bg-surface-muted"
                >
                    <Eye className="size-3" aria-hidden />
                    Hiện lại
                </button>
            </li>
        );
    }

    const canRegenerate = item.options.length < review.maxOptions;
    return (
        <li
            id={`academic-card-${item.key}`}
            className={cn('scroll-mt-2 p-3.5 transition-colors', active && 'bg-brand-soft/40 shadow-[inset_3px_0_0_var(--brand)]')}
            aria-label={`Gợi ý cho dòng ${item.line}`}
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
                            aria-label="Gợi ý trước"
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
                            aria-label="Gợi ý sau"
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
                title="Bôi chọn câu này trong editor"
            >
                <span className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-ink-subtle">
                    Câu gốc
                    <span className="font-normal normal-case tracking-normal text-brand">xem trong bài ↗</span>
                </span>
                <span className="mt-0.5 block text-[12px] leading-relaxed text-ink-muted">
                    {option ? <DiffText option={option} side="original" /> : item.original}
                </span>
            </button>

            {option ? (
                <div className="mt-2 rounded-lg border border-line bg-canvas-accent px-3 py-2">
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-ink-subtle">Gợi ý</span>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-ink" aria-live="polite">
                        <DiffText option={option} side="suggestion" />
                    </p>
                    {option.warnings.length > 0 && (
                        <ul className="mt-2 space-y-1">
                            {option.warnings.map((warning) => (
                                <li key={warning} className="flex items-start gap-1.5 text-[10.5px] text-warn-ink">
                                    <TriangleAlert className="mt-px size-3 shrink-0" aria-hidden />
                                    {warningLabel(warning)}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            ) : (
                <p className="mt-2 rounded-lg border border-dashed border-line px-3 py-2 text-[11.5px] leading-relaxed text-ink-muted">
                    Câu này có thể chưa đủ học thuật, nhưng model chưa có bản sửa giữ đúng ý của bạn. Bạn có thể nhờ tạo gợi ý hoặc tự sửa.
                </p>
            )}

            {item.note && <p className="mt-2 text-[11px] leading-relaxed text-danger-ink">{item.note}</p>}

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {option && (
                    <button
                        type="button"
                        onClick={() => review.accept(item.key)}
                        disabled={item.regenerating}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-brand px-2.5 py-1.5 text-[11px] font-semibold text-brand-ink hover:bg-brand-hover disabled:cursor-default disabled:opacity-50"
                    >
                        <Check className="size-3.5" aria-hidden />
                        Chấp nhận
                    </button>
                )}
                <button
                    type="button"
                    onClick={() => void review.regenerate(item.key)}
                    disabled={item.regenerating || !canRegenerate}
                    title={canRegenerate ? 'Tạo một gợi ý khác cho câu này' : 'Đã đạt số gợi ý tối đa cho câu này'}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-[11px] font-medium text-ink hover:bg-surface-muted disabled:cursor-default disabled:opacity-50"
                >
                    {item.regenerating ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    ) : option ? (
                        <RefreshCw className="size-3.5" aria-hidden />
                    ) : (
                        <WandSparkles className="size-3.5" aria-hidden />
                    )}
                    {item.regenerating ? 'Đang tạo…' : option ? 'Gợi ý khác' : 'Tạo gợi ý'}
                </button>
                <button
                    type="button"
                    onClick={() => review.dismiss(item.key)}
                    disabled={item.regenerating}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium text-ink-subtle hover:bg-surface-muted hover:text-ink disabled:cursor-default disabled:opacity-50"
                >
                    <X className="size-3.5" aria-hidden />
                    Bỏ qua
                </button>
            </div>
        </li>
    );
}

/** An open sentence in the inline view: the suggestion is in the editor, this row only finds it there. */
function InlineRow({ item, review, active }: { item: AcademicItem; review: AcademicReview; active: boolean }) {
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
                title="Tới câu này trong bài"
            >
                <span className="mt-px shrink-0 font-mono text-[10.5px] font-medium text-brand">dòng {item.line}</span>
                <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[11.5px] leading-relaxed text-ink-muted">{item.original}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        <PriorityBadge item={item} />
                        {!option && <span className="text-[10px] text-ink-subtle">chưa có gợi ý</span>}
                        {item.options.length > 1 && (
                            <span className="text-[10px] tabular-nums text-ink-subtle">gợi ý {item.current + 1}/{item.options.length}</span>
                        )}
                        {option && option.warnings.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-warn-ink">
                                <TriangleAlert className="size-3" aria-hidden />
                                cần đọc kỹ
                            </span>
                        )}
                        {item.regenerating && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-ink-subtle">
                                <Loader2 className="size-3 animate-spin" aria-hidden />
                                đang tạo
                            </span>
                        )}
                    </span>
                </span>
            </button>
            {item.note && <p className="px-3.5 pb-2.5 text-[11px] leading-relaxed text-danger-ink">{item.note}</p>}
        </li>
    );
}

export default function AcademicReviewer({ review }: { review: AcademicReview }) {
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
        <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-soft" aria-label="Academic reviewer">
            <div className="border-b border-line px-3.5 py-3">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                            <GraduationCap className="size-4 text-brand" aria-hidden />
                            Văn phong học thuật
                        </h3>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-ink-subtle">
                            Tìm câu chưa rõ, dài dòng hoặc chưa trang trọng và gợi ý cách viết lại giữ đúng ý. Ngữ pháp do reviewer Grammar xử lý.
                        </p>
                    </div>
                    {running ? (
                        <button
                            type="button"
                            onClick={review.cancel}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong px-2.5 py-1.5 text-[11px] font-medium text-ink hover:bg-surface-muted"
                        >
                            <Square className="size-3" aria-hidden />
                            Dừng
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => void review.run()}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-2.5 py-1.5 text-[11px] font-semibold text-brand-ink hover:bg-brand-hover"
                        >
                            <WandSparkles className="size-3.5" aria-hidden />
                            {state.status === 'idle' ? 'Phân tích' : 'Phân tích lại'}
                        </button>
                    )}
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-[10.5px] text-ink-subtle">
                    <ShieldCheck className="size-3.5 shrink-0 text-brand" aria-hidden />
                    Bài chỉ thay đổi khi bạn bấm Chấp nhận; mỗi thay đổi đều hoàn tác được.
                </p>
                <div className="mt-2 flex items-center gap-2">
                    <span className="text-[10.5px] text-ink-subtle">Kiểu xem</span>
                    <div role="radiogroup" aria-label="Kiểu xem gợi ý" className="inline-flex rounded-lg border border-line bg-surface-muted p-0.5">
                        {VIEW_MODES.map(({ id, label, icon: Icon, hint }) => (
                            <button
                                key={id}
                                type="button"
                                role="radio"
                                aria-checked={mode === id}
                                title={hint}
                                onClick={() => setMode(id)}
                                className={cn(
                                    'inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-medium transition-colors',
                                    mode === id ? 'bg-surface text-ink shadow-soft' : 'text-ink-muted hover:text-ink',
                                )}
                            >
                                <Icon className="size-3.5" aria-hidden />
                                {label}
                            </button>
                        ))}
                    </div>
                </div>
                {inline && (
                    <p className="mt-2 rounded-lg bg-surface-muted px-2.5 py-1.5 text-[10.5px] leading-relaxed text-ink-muted">
                        Gợi ý hiện ngay trong bài:{' '}
                        <del className="rounded bg-danger-soft px-0.5 text-danger-ink">chữ gạch đỏ</del> sẽ bị bỏ,{' '}
                        <ins className="rounded bg-accent-soft px-0.5 text-accent-soft-ink no-underline">chữ xanh</ins> sẽ được thêm.
                        Sau mỗi câu có nút <b className="font-semibold text-ink">✓ Nhận</b>, <b className="font-semibold text-ink">↻ Khác</b>{' '}
                        và <b className="font-semibold text-ink">✕</b> (bỏ qua).
                    </p>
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
                        <span>Tô các câu cần xem ngay trong bài. Bấm vào câu được tô để mở gợi ý của nó.</span>
                    </label>
                )}
            </div>

            {running && (
                <div className="border-b border-line px-3.5 py-2.5" role="status" aria-live="polite">
                    <div className="flex items-center justify-between text-[11px] text-ink-muted">
                        <span className="inline-flex items-center gap-1.5">
                            <Loader2 className="size-3.5 animate-spin" aria-hidden />
                            {state.total ? `Đã đọc ${state.done}/${state.total} câu` : 'Đang chuẩn bị bài…'}
                        </span>
                        <span>{state.items.length} câu cần xem</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                        <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${progress}%` }} />
                    </div>
                </div>
            )}

            <ErrorBanner message={state.error} />

            {review.isStale && (
                <div className="flex items-center gap-1.5 border-b border-warn-line bg-warn-soft px-3.5 py-1.5 text-[10.5px] text-warn-ink">
                    <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
                    File đã đổi sau lần phân tích; vị trí và gợi ý có thể đã cũ.
                </div>
            )}

            {state.status === 'idle' && (
                <EmptyPanel
                    icon={GraduationCap}
                    title="Chưa phân tích văn phong"
                    description="Bấm Phân tích để tìm các câu chưa đủ học thuật trong file đang mở. Bạn duyệt từng gợi ý: chấp nhận, xin gợi ý khác hoặc bỏ qua."
                />
            )}

            {state.items.length > 0 && (
                <div className="flex gap-1 border-b border-line px-3 py-2" role="tablist" aria-label="Lọc gợi ý">
                    {([['open', 'Cần xem'], ['accepted', 'Đã áp dụng'], ['dismissed', 'Đã bỏ qua']] as const).map(([id, label]) => (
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
                    title="Không có câu nào cần sửa"
                    description={`Đã đọc ${state.total} câu; model không thấy câu nào cần sửa về văn phong học thuật.`}
                />
            )}

            {state.items.length > 0 && visible.length === 0 && (
                <p className="px-3.5 py-6 text-center text-[11.5px] text-ink-subtle">
                    {filter === 'open'
                        ? running ? 'Đang tìm thêm câu cần xem…' : 'Bạn đã xử lý hết các gợi ý.'
                        : 'Chưa có câu nào ở mục này.'}
                </p>
            )}

            {inline && filter === 'open' && open.length > 0 && (
                <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
                    <button
                        type="button"
                        onClick={() => step(-1)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line px-2 py-1 text-[11px] font-medium text-ink hover:bg-surface-muted"
                    >
                        <ChevronLeft className="size-3.5" aria-hidden />
                        Câu trước
                    </button>
                    <span className="text-[11px] tabular-nums text-ink-subtle" aria-live="polite">
                        {position >= 0 ? `Câu ${position + 1}/${open.length}` : `${open.length} câu cần xem`}
                    </span>
                    <button
                        type="button"
                        onClick={() => step(1)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line px-2 py-1 text-[11px] font-medium text-ink hover:bg-surface-muted"
                    >
                        Câu sau
                        <ChevronRight className="size-3.5" aria-hidden />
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
