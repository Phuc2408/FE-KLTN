import { ExternalLink, Fingerprint, ScanSearch } from 'lucide-react';
import { ModuleState, PlagiarismResult } from '../types/research.type';
import {
    EmptyPanel,
    ErrorBanner,
    MetricCard,
    MockNotice,
    PanelHeader,
    RunButton,
} from './ResearchPanelUi';

export default function PlagiarismPanel({
    state,
    onRun,
    onJumpToLine,
}: {
    state: ModuleState<PlagiarismResult>;
    onRun: () => void;
    onJumpToLine: (line: number) => void;
}) {
    const result = state.result;

    return (
        <div className="flex h-full flex-col bg-canvas-accent">
            <PanelHeader
                title="Plagiarism Detection"
                description="Mô phỏng phát hiện đoạn tương đồng và nguồn cần kiểm tra lại."
                action={
                    <RunButton status={state.status} onClick={onRun} icon={ScanSearch}>
                        Kiểm tra
                    </RunButton>
                }
            />
            <MockNotice>
                Mock không truy cập Internet hoặc corpus thật. Tên nguồn và similarity chỉ dùng để kiểm thử giao diện.
            </MockNotice>

            <div className="scrollbar-slim flex-1 overflow-y-auto">
                <ErrorBanner message={state.error} />

                {!result && state.status !== 'running' && !state.error && (
                    <EmptyPanel
                        icon={Fingerprint}
                        title="Chưa kiểm tra trùng lặp"
                        description="Chạy bản mô phỏng để xem similarity score, đoạn trùng và luồng điều hướng về source."
                    />
                )}

                {state.status === 'running' && !result && (
                    <div className="space-y-3 p-4">
                        <div className="h-24 animate-shimmer rounded-xl border border-line bg-surface" />
                        <div className="h-32 animate-shimmer rounded-xl border border-line bg-surface" />
                    </div>
                )}

                {result && (
                    <div className="p-3">
                        <div className="grid grid-cols-3 gap-2">
                            <MetricCard
                                label="Tương đồng"
                                value={`${result.similarityScore}%`}
                                tone={result.similarityScore >= 25 ? 'warning' : 'good'}
                            />
                            <MetricCard label="Nguyên bản" value={`${result.originalityScore}%`} tone="good" />
                            <MetricCard label="Số từ" value={result.scannedWords} />
                        </div>

                        <section className="mt-3 overflow-hidden rounded-xl border border-line bg-surface shadow-soft">
                            <div className="flex items-center justify-between border-b border-line px-3.5 py-3">
                                <div>
                                    <h3 className="text-[13px] font-semibold text-ink">Đoạn cần đối chiếu</h3>
                                    <p className="mt-0.5 text-[10.5px] text-ink-subtle">
                                        {result.matches.length} match mô phỏng
                                    </p>
                                </div>
                            </div>

                            {result.matches.length === 0 ? (
                                <p className="p-6 text-center text-[12.5px] text-ink-muted">
                                    Không phát hiện đoạn tương đồng trong lần chạy mock này.
                                </p>
                            ) : (
                                <ul className="divide-y divide-line">
                                    {result.matches.map((match) => (
                                        <li key={match.id} className="p-3.5">
                                            <div className="flex items-center justify-between gap-3">
                                                <span className="rounded-full bg-warn-soft px-2 py-0.5 text-[10.5px] font-semibold text-warn-ink">
                                                    {match.similarity}% giống
                                                </span>
                                                <span className="text-[10px] uppercase tracking-wide text-ink-subtle">
                                                    {match.sourceType}
                                                </span>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => onJumpToLine(match.line)}
                                                className="mt-2 w-full cursor-pointer rounded-lg border-l-2 border-warn bg-warn-soft px-3 py-2 text-left"
                                            >
                                                <span className="line-clamp-3 text-[11.5px] leading-relaxed text-ink">
                                                    {match.excerpt}
                                                </span>
                                                <span className="mt-1 block font-mono text-[10px] text-warn-ink">
                                                    dòng {match.line}
                                                </span>
                                            </button>

                                            <div className="mt-2 rounded-lg border border-line bg-surface-muted p-2.5">
                                                <div className="flex items-start gap-2">
                                                    <ExternalLink className="mt-0.5 size-3.5 shrink-0 text-ink-subtle" aria-hidden />
                                                    <div className="min-w-0">
                                                        <p className="truncate text-[11.5px] font-medium text-ink">
                                                            {match.sourceTitle}
                                                        </p>
                                                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-ink-muted">
                                                            “{match.matchedText}”
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    </div>
                )}
            </div>
        </div>
    );
}
