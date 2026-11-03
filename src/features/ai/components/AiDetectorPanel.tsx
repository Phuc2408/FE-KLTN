'use client';

import { useId, useState } from 'react';
import { FileUp, Loader2, ScanLine, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/cn';
import { isMockEnabled } from '@/lib/mock/config';
import { AiDetectionResult } from '../types/ai.type';
import { highlightedText, percentage, validateAiFile } from '../utils/detection';

interface AiDetectorPanelProps {
    result: AiDetectionResult | null;
    isScanning: boolean;
    error: string | null;
    scannedSelection: boolean;
    hasSelection: boolean;
    hasDocument: boolean;
    canScan: boolean;
    isStale: boolean;
    canScanWholeDocument: boolean;
    isPreparingDocument: boolean;
    scannedDocument: boolean;
    onScanWholeDocument: () => void | Promise<void>;
    onScanDocument: () => void | Promise<void>;
    onScanSelection: () => void | Promise<void>;
    onScanFile: (file: File) => void | Promise<void>;
    onScanText: (text: string) => void | Promise<void>;
    onCancel: () => void;
}

export default function AiDetectorPanel({
    result, isScanning, error, scannedSelection, hasSelection, hasDocument, canScan, isStale,
    onScanDocument, onScanSelection, onScanFile, onScanText, onCancel,
    canScanWholeDocument, isPreparingDocument, scannedDocument, onScanWholeDocument,
}: AiDetectorPanelProps) {
    const uploadId = useId();
    const [plainText, setPlainText] = useState('');
    const [fileError, setFileError] = useState<string | null>(null);
    const [onlyFlagged, setOnlyFlagged] = useState(true);
    const disabled = isScanning || !canScan;

    return (
        <div className="flex h-full flex-col bg-surface">
            <div className="shrink-0 space-y-2 border-b border-line p-3">
                {isMockEnabled() && (
                    <p className="rounded bg-warn-soft p-2 text-xs text-warn-ink" role="status">
                        Chế độ mock: dữ liệu mô phỏng để thử giao diện, không phải kết quả detector.
                    </p>
                )}
                <button type="button" onClick={() => { setFileError(null); void onScanWholeDocument(); }}
                    disabled={disabled || !canScanWholeDocument || isMockEnabled()}
                    className="inline-flex h-9 w-full items-center justify-center gap-2 rounded bg-brand px-2 text-xs font-semibold text-brand-ink disabled:opacity-45">
                    {isScanning && scannedDocument ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ScanLine className="size-4" aria-hidden />}
                    Quét toàn bộ tài liệu
                </button>
                <p className="text-[11px] leading-relaxed text-ink-subtle">
                    Tự lưu và dựng PDF trước khi quét, gồm nội dung các chương được gọi từ tệp chính.
                </p>
                <div className="flex gap-2">
                    <button type="button" onClick={() => { setFileError(null); void onScanDocument(); }} disabled={disabled || !hasDocument}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded border border-line px-2 text-xs font-semibold disabled:opacity-45">
                        Quét source đang mở
                    </button>
                    <button type="button" onClick={() => { setFileError(null); void onScanSelection(); }} disabled={disabled || !hasSelection || !hasDocument}
                        className="rounded border border-line px-2 text-xs disabled:opacity-45">
                        Quét đoạn chọn
                    </button>
                </div>
                <p className="text-[11px] leading-relaxed text-ink-subtle">Quét source chỉ đọc tệp đang mở, không đọc các tệp input/include.</p>
                <div className="flex items-center gap-2">
                    <label htmlFor={uploadId} className={cn(
                        'inline-flex items-center gap-1.5 rounded border border-line px-2 py-1.5 text-xs',
                        disabled ? 'opacity-45' : 'cursor-pointer hover:bg-surface-muted',
                    )}>
                        <FileUp className="size-3.5" aria-hidden /> Tải TXT / PDF
                    </label>
                    <input id={uploadId} type="file" accept=".txt,.pdf,text/plain,application/pdf" disabled={disabled}
                        className="sr-only" onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = '';
                            if (!file) return;
                            const message = validateAiFile(file);
                            setFileError(message);
                            if (message) onCancel();
                            else void onScanFile(file);
                        }} />
                    {isScanning && <button type="button" onClick={onCancel} className="ml-auto text-xs text-ink-muted">Hủy chờ</button>}
                </div>
                <details>
                    <summary className="cursor-pointer text-xs text-brand">Dán văn bản sạch</summary>
                    <label className="mt-2 block text-xs text-ink-muted">
                        Nội dung tiếng Anh
                        <textarea value={plainText} onChange={(event) => setPlainText(event.target.value)}
                            disabled={disabled} maxLength={200000} rows={5}
                            className="mt-1 w-full resize-y rounded border border-line bg-surface p-2 text-xs text-ink"
                            placeholder="Dán văn bản bài báo, các đoạn cách nhau bằng một dòng trống." />
                    </label>
                    <button type="button" disabled={disabled || !plainText.trim()} onClick={() => { setFileError(null); void onScanText(plainText); }}
                        className="mt-1 rounded bg-brand px-3 py-1.5 text-xs font-semibold text-brand-ink disabled:opacity-45">Phân tích văn bản</button>
                </details>
                <p className="text-[11px] leading-relaxed text-ink-subtle">
                    Dành cho bài báo CS tiếng Anh. Cần ít nhất 5 đơn vị phân tích; nên có khoảng 1.300 từ trở lên.
                    TXT/PDF tối đa 20 MB; PDF quét ảnh cần OCR.
                    {isMockEnabled() && ' Chế độ mock chỉ đọc TXT; PDF cần BE thật.'}
                </p>
                {!canScan && <p className="text-xs text-warn-ink">Cần quyền owner hoặc editor để dùng AI trong dự án này.</p>}
            </div>

            <div className="scrollbar-slim flex-1 space-y-3 overflow-y-auto p-3">
                {(error || fileError) && <div role="alert" className="flex gap-2 rounded border border-danger-line bg-danger-soft p-3 text-xs text-danger-ink">
                    <TriangleAlert className="size-4 shrink-0" aria-hidden /> {fileError || error}
                </div>}
                {isScanning && <p role="status" className="text-xs text-ink-muted">{isPreparingDocument
                    ? 'Đang lưu nội dung và dựng PDF toàn bộ tài liệu…'
                    : 'Đang phân tích… Tài liệu dài có thể cần đến hai phút.'} Hủy chờ sẽ ngừng chờ kết quả; lượt xử lý đã nhận có thể vẫn tiếp tục.</p>}
                {isStale && <p role="status" className="rounded bg-warn-soft p-2 text-xs text-warn-ink">{scannedDocument ? 'Nội dung dự án' : 'File'} đã thay đổi sau khi gửi quét. Kết quả thuộc bản nội dung trước đó; hãy quét lại.</p>}
                {!result && !isScanning && !error && <p className="py-6 text-center text-sm text-ink-muted">Quét file/đoạn chọn, dán văn bản hoặc tải TXT/PDF để bắt đầu.</p>}
                {result && (
                    <>
                        <div className="grid grid-cols-2 gap-2">
                            <section className="rounded-lg border border-line p-3">
                                <h3 className="text-[11px] font-medium text-ink-muted">Tỷ lệ AI ước lượng</h3>
                                <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{percentage(result.estimation.pihat_clipped)}</p>
                                <p className="mt-1 text-[11px] text-ink-muted">Khoảng tin cậy 95%: {percentage(result.estimation.interval_clipped[0])} – {percentage(result.estimation.interval_clipped[1])}</p>
                            </section>
                            <section className="rounded-lg border border-line p-3">
                                <h3 className="text-[11px] font-medium text-ink-muted">Kiểm định có chứa AI</h3>
                                <p className={cn('mt-2 text-sm font-semibold', result.decision.flag ? 'text-danger-ink' : 'text-ink')}>
                                    {result.decision.flag ? 'Phát hiện dấu hiệu AI' : 'Chưa đủ bằng chứng có AI'}
                                </p>
                                <p className="mt-1 text-[11px] text-ink-muted">Mức ý nghĩa danh nghĩa: {percentage(result.decision.alpha)}</p>
                            </section>
                        </div>
                        <p className="break-words text-[11px] text-ink-muted">
                            {result.n_units} đoạn phân tích · {result.n_words} từ
                            {scannedDocument ? ' · toàn bộ tài liệu (PDF)' : ''}
                            {scannedSelection ? ' · phần đã chọn' : ''}
                            {result.input.filename ? ` · ${result.input.filename}` : result.input.format === 'latex' ? ' · trích từ file LaTeX hiện tại' : ''}
                        </p>
                        {result.warnings.map((warning, index) => <p key={index} className="rounded border-l-2 border-warn-line bg-warn-soft p-2 text-xs leading-relaxed text-warn-ink">{warning}</p>)}
                        <section>
                            <h3 className="text-xs font-semibold text-ink">Văn bản đã phân tích</h3>
                            <p className="mb-2 mt-1 text-[11px] leading-relaxed text-ink-muted">
                                {result.n_flagged_units}/{result.n_units} đoạn được tô theo HMM. Màu tô chỉ gợi ý vị trí cần xem lại, độc lập với kiểm định toàn bài.
                            </p>
                            <div aria-label="Văn bản đã phân tích và các đoạn được tô" className="max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-surface-muted p-3 text-xs leading-6 text-ink">
                                {highlightedText(result).map((part, index) => part.unit
                                    ? <mark key={index} className="rounded bg-warn-soft text-warn-ink"
                                        title={`Điểm HMM: ${part.unit.post === null ? '—' : percentage(part.unit.post)}; p = ${part.unit.p}`}>{part.text}</mark>
                                    : <span key={index}>{part.text}</span>)}
                            </div>
                            <p className="mt-1 text-[11px] text-ink-subtle">Màu tô nằm trên văn bản đã trích và chuẩn hóa; không đại diện cho số dòng trong source LaTeX.</p>
                        </section>
                        <section>
                            <div className="flex items-center justify-between">
                                <h3 className="text-xs font-semibold text-ink">Chi tiết các đoạn</h3>
                                <button type="button" aria-pressed={onlyFlagged} onClick={() => setOnlyFlagged(!onlyFlagged)} className="text-[11px] text-brand">
                                    {onlyFlagged ? 'Xem tất cả' : 'Chỉ đoạn được tô'}
                                </button>
                            </div>
                            <ul className="mt-2 space-y-2">
                                {result.units.filter((unit) => !onlyFlagged || unit.flagged).map((unit) => (
                                    <li key={unit.idx} className="rounded border border-line p-2">
                                        <p className="mb-1 text-[11px] text-ink-muted">Đoạn {unit.idx + 1} · Điểm HMM: {unit.post === null ? '—' : percentage(unit.post)} · p = {unit.p}</p>
                                        <p className="text-xs leading-relaxed text-ink">{result.text.slice(unit.start, unit.end)}</p>
                                    </li>
                                ))}
                            </ul>
                            {onlyFlagged && result.n_flagged_units === 0 && <p className="mt-2 text-xs text-ink-muted">Không có đoạn nào vượt ngưỡng tô màu.</p>}
                        </section>
                        <details className="text-[11px] text-ink-muted">
                            <summary className="cursor-pointer">Thống kê kiểm định</summary>
                            <p className="mt-1">Zₖ = {result.decision.statistic.toFixed(3)} · ngưỡng = {result.decision.threshold.toFixed(3)} · p = {result.decision.p_value.toPrecision(3)}</p>
                        </details>
                        <p className="border-t border-line pt-2 text-[11px] leading-relaxed text-ink-subtle">
                            Kết quả nghiên cứu, không dùng làm bằng chứng duy nhất để kết luận gian lận. Khoảng 95% là mức danh nghĩa; độ phủ thực nghiệm có thể thấp hơn.
                        </p>
                    </>
                )}
            </div>
        </div>
    );
}
