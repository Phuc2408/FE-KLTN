'use client';

import { useId, useState } from 'react';
import { FileUp, Loader2, ScanLine, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/cn';
import { isMockEnabled } from '@/lib/mock/config';
import { AiDetectionResult } from '../types/ai.type';
import { highlightedText, percentage, validateAiFile } from '../utils/detection';
import { useT } from '@/lib/i18n';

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
    const { t } = useT();
    const uploadId = useId();
    const [plainText, setPlainText] = useState('');
    const [fileError, setFileError] = useState<string | null>(null);
    const [onlyFlagged, setOnlyFlagged] = useState(true);
    const disabled = isScanning || !canScan;

    return (
        <div className="flex h-full flex-col bg-surface">
            <div className="shrink-0 space-y-2 border-b border-line p-3">
                {isMockEnabled() && (
                    <p className="rounded bg-warn-soft p-2 text-xs text-warn-ink" role="status">{t("Mock mode: simulated data to try the interface, not detector results.")}</p>
                )}
                <button type="button" onClick={() => { setFileError(null); void onScanWholeDocument(); }}
                    disabled={disabled || !canScanWholeDocument || isMockEnabled()}
                    className="inline-flex h-9 w-full items-center justify-center gap-2 rounded bg-brand px-2 text-xs font-semibold text-brand-ink disabled:opacity-45">
                    {isScanning && scannedDocument ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ScanLine className="size-4" aria-hidden />}{t("Scan the whole document")}</button>
                <p className="text-[11px] leading-relaxed text-ink-subtle">{t("Saves and builds the PDF before scanning, including the chapters the main file pulls in.")}</p>
                <div className="flex gap-2">
                    <button type="button" onClick={() => { setFileError(null); void onScanDocument(); }} disabled={disabled || !hasDocument}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded border border-line px-2 text-xs font-semibold disabled:opacity-45">{t("Scan the open source")}</button>
                    <button type="button" onClick={() => { setFileError(null); void onScanSelection(); }} disabled={disabled || !hasSelection || !hasDocument}
                        className="rounded border border-line px-2 text-xs disabled:opacity-45">{t("Scan the selection")}</button>
                </div>
                <p className="text-[11px] leading-relaxed text-ink-subtle">{t("Scanning the source reads only the open file, not its input/include files.")}</p>
                <div className="flex items-center gap-2">
                    <label htmlFor={uploadId} className={cn(
                        'inline-flex items-center gap-1.5 rounded border border-line px-2 py-1.5 text-xs',
                        disabled ? 'opacity-45' : 'cursor-pointer hover:bg-surface-muted',
                    )}>
                        <FileUp className="size-3.5" aria-hidden />{" "}{t("Upload TXT / PDF")}</label>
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
                    {isScanning && <button type="button" onClick={onCancel} className="ml-auto text-xs text-ink-muted">{t("Stop waiting")}</button>}
                </div>
                <details>
                    <summary className="cursor-pointer text-xs text-brand">{t("Paste plain text")}</summary>
                    <label className="mt-2 block text-xs text-ink-muted">{t("English text")}<textarea value={plainText} onChange={(event) => setPlainText(event.target.value)}
                            disabled={disabled} maxLength={200000} rows={5}
                            className="mt-1 w-full resize-y rounded border border-line bg-surface p-2 text-xs text-ink"
                            placeholder={t("Paste the paper text, with a blank line between paragraphs.")} />
                    </label>
                    <button type="button" disabled={disabled || !plainText.trim()} onClick={() => { setFileError(null); void onScanText(plainText); }}
                        className="mt-1 rounded bg-brand px-3 py-1.5 text-xs font-semibold text-brand-ink disabled:opacity-45">{t("Analyse text")}</button>
                </details>
                <p className="text-[11px] leading-relaxed text-ink-subtle">{t("Made for English computer science papers. It needs at least 5 analysis units; about 1,300 words or more is best. TXT/PDF up to 20 MB; scanned PDFs need OCR.")}{isMockEnabled() && t(" Mock mode reads TXT only; PDFs need the real backend.")}
                </p>
                {!canScan && <p className="text-xs text-warn-ink">{t("You need the owner or editor role to use AI in this project.")}</p>}
            </div>

            <div className="scrollbar-slim flex-1 space-y-3 overflow-y-auto p-3">
                {(error || fileError) && <div role="alert" className="flex gap-2 rounded border border-danger-line bg-danger-soft p-3 text-xs text-danger-ink">
                    <TriangleAlert className="size-4 shrink-0" aria-hidden /> {t(fileError || error || '')}
                </div>}
                {isScanning && <p role="status" className="text-xs text-ink-muted">{isPreparingDocument
                    ? t("Saving the content and building the PDF of the whole document…")
                    : t("Analysing… A long document can take up to two minutes.")}{" "}{t("Stop waiting only stops waiting for the result; a scan already accepted may keep running.")}</p>}
                {isStale && <p role="status" className="rounded bg-warn-soft p-2 text-xs text-warn-ink">{scannedDocument
                    ? t("The project content changed after the scan was sent. The result belongs to the earlier content; scan again.")
                    : t("The file changed after the scan was sent. The result belongs to the earlier content; scan again.")}</p>}
                {!result && !isScanning && !error && <p className="py-6 text-center text-sm text-ink-muted">{t("Scan the file or a selection, paste text, or upload a TXT/PDF to start.")}</p>}
                {result && (
                    <>
                        <div className="grid grid-cols-2 gap-2">
                            <section className="rounded-lg border border-line p-3">
                                <h3 className="text-[11px] font-medium text-ink-muted">{t("Estimated AI share")}</h3>
                                <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{percentage(result.estimation.pihat_clipped)}</p>
                                <p className="mt-1 text-[11px] text-ink-muted">{t("95% confidence interval: {value} – {value2}", { value: percentage(result.estimation.interval_clipped[0]), value2: percentage(result.estimation.interval_clipped[1]) })}</p>
                            </section>
                            <section className="rounded-lg border border-line p-3">
                                <h3 className="text-[11px] font-medium text-ink-muted">{t("Test for AI content")}</h3>
                                <p className={cn('mt-2 text-sm font-semibold', result.decision.flag ? 'text-danger-ink' : 'text-ink')}>
                                    {result.decision.flag ? t("Signs of AI detected") : t("Not enough evidence of AI")}
                                </p>
                                <p className="mt-1 text-[11px] text-ink-muted">{t("Nominal significance level: {value}", { value: percentage(result.decision.alpha) })}</p>
                            </section>
                        </div>
                        <p className="break-words text-[11px] text-ink-muted">
                            {t("{units} {unitWord} analysed · {words} {wordWord}", { units: result.n_units, unitWord: result.n_units === 1 ? t("unit") : t("units"), words: result.n_words, wordWord: result.n_words === 1 ? t("word") : t("words") })}
                            {scannedDocument ? t(" · whole document (PDF)") : ''}
                            {scannedSelection ? t(" · selection") : ''}
                            {result.input.filename ? ` · ${result.input.filename}` : result.input.format === 'latex' ? t(" · extracted from the current LaTeX file") : ''}
                        </p>
                        {result.warnings.map((warning, index) => <p key={index} className="rounded border-l-2 border-warn-line bg-warn-soft p-2 text-xs leading-relaxed text-warn-ink">{t(warning)}</p>)}
                        <section>
                            <h3 className="text-xs font-semibold text-ink">{t("Analysed text")}</h3>
                            <p className="mb-2 mt-1 text-[11px] leading-relaxed text-ink-muted">{t("{n_flagged_units}/{n_units} units highlighted by the HMM. The highlights only suggest where to look again and are independent of the whole-text test.", { n_flagged_units: result.n_flagged_units, n_units: result.n_units })}</p>
                            <div aria-label={t("Analysed text with highlighted units")} className="max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-surface-muted p-3 text-xs leading-6 text-ink">
                                {highlightedText(result).map((part, index) => part.unit
                                    ? <mark key={index} className="rounded bg-warn-soft text-warn-ink"
                                        title={t("HMM score: {score}; p = {p}", { score: part.unit.post === null ? '—' : percentage(part.unit.post), p: part.unit.p })}>{part.text}</mark>
                                    : <span key={index}>{part.text}</span>)}
                            </div>
                            <p className="mt-1 text-[11px] text-ink-subtle">{t("Highlights are on the extracted, normalised text; they do not map to line numbers in the LaTeX source.")}</p>
                        </section>
                        <section>
                            <div className="flex items-center justify-between">
                                <h3 className="text-xs font-semibold text-ink">{t("Unit details")}</h3>
                                <button type="button" aria-pressed={onlyFlagged} onClick={() => setOnlyFlagged(!onlyFlagged)} className="text-[11px] text-brand">
                                    {onlyFlagged ? t("Show all") : t("Highlighted only")}
                                </button>
                            </div>
                            <ul className="mt-2 space-y-2">
                                {result.units.filter((unit) => !onlyFlagged || unit.flagged).map((unit) => (
                                    <li key={unit.idx} className="rounded border border-line p-2">
                                        <p className="mb-1 text-[11px] text-ink-muted">{t("Unit {number} · HMM score: {score} · p = {p}", { number: unit.idx + 1, score: unit.post === null ? '—' : percentage(unit.post), p: unit.p })}</p>
                                        <p className="text-xs leading-relaxed text-ink">{result.text.slice(unit.start, unit.end)}</p>
                                    </li>
                                ))}
                            </ul>
                            {onlyFlagged && result.n_flagged_units === 0 && <p className="mt-2 text-xs text-ink-muted">{t("No unit passes the highlight threshold.")}</p>}
                        </section>
                        <details className="text-[11px] text-ink-muted">
                            <summary className="cursor-pointer">{t("Test statistics")}</summary>
                            <p className="mt-1">{t("Zₖ = {value} · threshold = {value2} · p = {value3}", { value: result.decision.statistic.toFixed(3), value2: result.decision.threshold.toFixed(3), value3: result.decision.p_value.toPrecision(3) })}</p>
                        </details>
                        <p className="border-t border-line pt-2 text-[11px] leading-relaxed text-ink-subtle">{t("A research result: never use it as the only evidence of misconduct. The 95% interval is nominal; the observed coverage can be lower.")}</p>
                    </>
                )}
            </div>
        </div>
    );
}
