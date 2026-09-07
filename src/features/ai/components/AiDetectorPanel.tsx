'use client';

import { useState } from 'react';
import {
    Copy,
    Loader2,
    RotateCcw,
    ScanLine,
    Sparkles,
    ThumbsDown,
    ThumbsUp,
    TriangleAlert,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { AiDetectionResult, AiRiskLevel, AiSentence } from '../types/ai.type';

interface AiDetectorPanelProps {
    result: AiDetectionResult | null;
    isScanning: boolean;
    error: string | null;
    scannedSelection: boolean;
    hasSelection: boolean;
    onScanDocument: () => void;
    onScanSelection: () => void;
    onJumpToLine: (line: number) => void;
    onApplySuggestion: (sentence: AiSentence) => void;
}

const LEVEL_META: Record<AiRiskLevel, { label: string; text: string; bg: string; ring: string }> = {
    low: {
        label: 'Rủi ro thấp',
        text: 'text-brand',
        bg: 'bg-brand-soft',
        ring: 'stroke-brand',
    },
    medium: {
        label: 'Cần xem lại',
        text: 'text-amber-600 dark:text-amber-400',
        bg: 'bg-amber-500/12',
        ring: 'stroke-amber-500',
    },
    high: {
        label: 'Rủi ro cao',
        text: 'text-danger-ink',
        bg: 'bg-danger-soft',
        ring: 'stroke-[var(--danger)]',
    },
};

export default function AiDetectorPanel({
    result,
    isScanning,
    error,
    scannedSelection,
    hasSelection,
    onScanDocument,
    onScanSelection,
    onJumpToLine,
    onApplySuggestion,
}: AiDetectorPanelProps) {
    const [filter, setFilter] = useState<AiRiskLevel | 'all'>('all');

    const sentences = result
        ? [...result.sentences]
              .filter((sentence) => filter === 'all' || sentence.level === filter)
              .sort((first, second) => second.score - first.score)
        : [];

    return (
        <div className="flex h-full flex-col bg-surface">
            {/* Actions */}
            <div className="shrink-0 border-b border-line p-3">
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={onScanDocument}
                        disabled={isScanning}
                        className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand px-3 text-[13px] font-semibold text-brand-ink shadow-soft transition-all hover:bg-brand-hover active:scale-[0.985] disabled:opacity-60"
                    >
                        {isScanning ? (
                            <Loader2 className="size-4 animate-spin" aria-hidden />
                        ) : (
                            <ScanLine className="size-4" aria-hidden />
                        )}
                        {isScanning ? 'Đang quét…' : 'Quét toàn văn'}
                    </button>

                    <button
                        type="button"
                        onClick={onScanSelection}
                        disabled={isScanning || !hasSelection}
                        title={hasSelection ? 'Quét phần đang bôi đen' : 'Hãy bôi đen một đoạn trước'}
                        className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:bg-surface-muted disabled:opacity-45"
                    >
                        Quét đoạn chọn
                    </button>
                </div>

                {/* Rule 92: AI-generated output is labelled as such. */}
                <p className="mt-2 text-[11px] leading-relaxed text-ink-subtle">
                    Kết quả do AI ước lượng, mang tính tham khảo — không phải bằng chứng kết luận.
                </p>
            </div>

            <div className="scrollbar-slim flex-1 overflow-y-auto">
                {error && (
                    <div className="m-3 flex items-start gap-2 rounded-lg border border-danger-line bg-danger-soft px-3 py-2.5 text-[13px] text-danger-ink">
                        <TriangleAlert className="mt-px size-4 shrink-0" aria-hidden />
                        {error}
                    </div>
                )}

                {!result && !error && !isScanning && (
                    <div className="flex flex-col items-center px-8 py-14 text-center">
                        <span className="grid size-14 place-items-center rounded-2xl border border-line bg-surface-muted text-ink-subtle">
                            <Sparkles className="size-6" aria-hidden />
                        </span>
                        <p className="mt-4 text-sm font-semibold text-ink">Chưa quét lần nào</p>
                        <p className="mt-1.5 max-w-[240px] text-[13px] leading-relaxed text-ink-muted">
                            Bấm <strong>Quét toàn văn</strong> để ước lượng tỉ lệ nội dung có thể do AI
                            sinh ra.
                        </p>
                    </div>
                )}

                {result && (
                    <>
                        <ScoreSummary result={result} scannedSelection={scannedSelection} />

                        <FeedbackBar onRescan={onScanDocument} />

                        <div className="flex items-center gap-1 border-y border-line px-3 py-2">
                            {(['all', 'high', 'medium', 'low'] as const).map((value) => (
                                <button
                                    key={value}
                                    type="button"
                                    onClick={() => setFilter(value)}
                                    className={cn(
                                        'cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors',
                                        filter === value
                                            ? 'bg-brand-soft text-brand-soft-ink'
                                            : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                                    )}
                                >
                                    {value === 'all'
                                        ? `Tất cả (${result.sentences.length})`
                                        : `${LEVEL_META[value].label} (${
                                              result.sentences.filter((item) => item.level === value).length
                                          })`}
                                </button>
                            ))}
                        </div>

                        {sentences.length === 0 ? (
                            <p className="p-6 text-center text-[13px] text-ink-muted">
                                Không có câu nào ở mức này.
                            </p>
                        ) : (
                            <ul className="divide-y divide-line">
                                {sentences.map((sentence) => (
                                    <SentenceRow
                                        key={sentence.id}
                                        sentence={sentence}
                                        onJumpToLine={onJumpToLine}
                                        onApplySuggestion={onApplySuggestion}
                                    />
                                ))}
                            </ul>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

/**
 * Rule 98: AI output needs a feedback loop rather than being a static verdict.
 * The vote is local-only for now; wire it to the service when one exists.
 */
function FeedbackBar({ onRescan }: { onRescan: () => void }) {
    const [vote, setVote] = useState<'up' | 'down' | null>(null);

    return (
        <div className="flex items-center gap-2 border-t border-line px-4 py-2.5">
            <span className="text-[11.5px] text-ink-muted">Kết quả có hữu ích không?</span>

            <div className="flex items-center gap-0.5">
                <button
                    type="button"
                    onClick={() => setVote('up')}
                    aria-label="Kết quả hữu ích"
                    aria-pressed={vote === 'up'}
                    className={cn(
                        'grid size-7 cursor-pointer place-items-center rounded-md transition-colors',
                        vote === 'up'
                            ? 'bg-brand-soft text-brand-soft-ink'
                            : 'text-ink-subtle hover:bg-surface-muted hover:text-ink'
                    )}
                >
                    <ThumbsUp className="size-3.5" aria-hidden />
                </button>
                <button
                    type="button"
                    onClick={() => setVote('down')}
                    aria-label="Kết quả chưa chính xác"
                    aria-pressed={vote === 'down'}
                    className={cn(
                        'grid size-7 cursor-pointer place-items-center rounded-md transition-colors',
                        vote === 'down'
                            ? 'bg-danger-soft text-danger-ink'
                            : 'text-ink-subtle hover:bg-surface-muted hover:text-ink'
                    )}
                >
                    <ThumbsDown className="size-3.5" aria-hidden />
                </button>
            </div>

            <button
                type="button"
                onClick={onRescan}
                className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-[11.5px] font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
            >
                <RotateCcw className="size-3" aria-hidden />
                Quét lại
            </button>

            {vote && (
                <span role="status" className="sr-only">
                    Đã ghi nhận phản hồi của bạn.
                </span>
            )}
        </div>
    );
}

function ScoreSummary({
    result,
    scannedSelection,
}: {
    result: AiDetectionResult;
    scannedSelection: boolean;
}) {
    const meta = LEVEL_META[result.level];
    const radius = 34;
    const circumference = 2 * Math.PI * radius;
    const dash = (result.overallScore / 100) * circumference;

    return (
        <div className="flex items-center gap-4 p-4">
            <div className="relative shrink-0">
                <svg width="88" height="88" viewBox="0 0 88 88" aria-hidden>
                    <circle
                        cx="44"
                        cy="44"
                        r={radius}
                        fill="none"
                        strokeWidth="8"
                        className="stroke-line"
                    />
                    <circle
                        cx="44"
                        cy="44"
                        r={radius}
                        fill="none"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={`${dash} ${circumference}`}
                        transform="rotate(-90 44 44)"
                        className={meta.ring}
                    />
                </svg>
                <span className="absolute inset-0 grid place-items-center">
                    <span className={cn('text-xl font-semibold tabular-nums', meta.text)}>
                        {result.overallScore}%
                    </span>
                </span>
            </div>

            <div className="min-w-0">
                <span
                    className={cn(
                        'inline-block rounded-full px-2.5 py-1 text-[11.5px] font-semibold',
                        meta.bg,
                        meta.text
                    )}
                >
                    {meta.label}
                </span>
                <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">
                    Ước lượng tỉ lệ nội dung do AI sinh ra trên{' '}
                    <strong className="text-ink">{result.sentences.length}</strong> câu (
                    {result.wordCount} từ)
                    {scannedSelection && ' trong đoạn đã chọn'}.
                </p>
            </div>
        </div>
    );
}

function SentenceRow({
    sentence,
    onJumpToLine,
    onApplySuggestion,
}: {
    sentence: AiSentence;
    onJumpToLine: (line: number) => void;
    onApplySuggestion: (sentence: AiSentence) => void;
}) {
    const meta = LEVEL_META[sentence.level];
    const [showSuggestion, setShowSuggestion] = useState(false);

    return (
        <li className="px-3 py-3">
            <div className="flex items-start gap-2.5">
                <span
                    className={cn(
                        'mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums',
                        meta.bg,
                        meta.text
                    )}
                >
                    {sentence.score}%
                </span>

                <button
                    type="button"
                    onClick={() => onJumpToLine(sentence.line)}
                    title={`Tới dòng ${sentence.line}`}
                    className="min-w-0 flex-1 cursor-pointer text-left"
                >
                    <span className="line-clamp-3 text-[13px] leading-relaxed text-ink">
                        {sentence.text}
                    </span>
                    <span className="mt-1 block font-mono text-[10.5px] text-ink-subtle">
                        dòng {sentence.line}
                    </span>
                </button>
            </div>

            {sentence.suggestion && (
                <div className="mt-2 pl-[46px]">
                    <button
                        type="button"
                        onClick={() => setShowSuggestion((value) => !value)}
                        className="cursor-pointer text-[11.5px] font-medium text-brand transition-opacity hover:opacity-80"
                    >
                        {showSuggestion ? 'Ẩn gợi ý' : 'Gợi ý viết lại'}
                    </button>

                    {showSuggestion && (
                        <div className="mt-1.5 animate-fade-in rounded-lg border border-line bg-surface-muted p-2.5">
                            <p className="text-[12.5px] leading-relaxed text-ink-muted">
                                {sentence.suggestion}
                            </p>
                            <button
                                type="button"
                                onClick={() => onApplySuggestion(sentence)}
                                className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2 py-1 text-[11.5px] font-medium text-ink transition-colors hover:bg-surface-muted"
                            >
                                <Copy className="size-3" aria-hidden />
                                Thay vào bài
                            </button>
                        </div>
                    )}
                </div>
            )}
        </li>
    );
}
