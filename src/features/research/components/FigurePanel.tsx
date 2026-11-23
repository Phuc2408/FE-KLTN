'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { Braces, Download, ImagePlus, Loader2, Shapes, WandSparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { FigureDraft, ModuleState } from '../types/research.type';
import { EmptyPanel, ErrorBanner, MockNotice, PanelHeader } from './ResearchPanelUi';
import { msg, useT } from '@/lib/i18n';

const layoutOptions: Array<{ value: FigureDraft['layout']; label: string }> = [
    { value: 'pipeline', label: msg("Pipeline") },
    { value: 'architecture', label: msg("Architecture") },
    { value: 'cycle', label: msg("Cycle") },
];

const paletteOptions: Array<{ value: FigureDraft['palette']; label: string; swatch: string }> = [
    { value: 'blue', label: msg("Blue"), swatch: 'bg-blue-600' },
    { value: 'green', label: msg("Green"), swatch: 'bg-emerald-600' },
    { value: 'violet', label: msg("Violet"), swatch: 'bg-violet-600' },
];

const filenameFromTitle = (title: string) =>
    `${title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48) || 'technical-figure'}.svg`;

export default function FigurePanel({
    state,
    onGenerate,
    onInsert,
}: {
    state: ModuleState<FigureDraft>;
    onGenerate: (
        prompt: string,
        options: Pick<FigureDraft, 'layout' | 'palette'>
    ) => void;
    onInsert: (file: File) => Promise<void>;
}) {
    const { t } = useT();
    const [prompt, setPrompt] = useState(t("Research Paper Review Assistant architecture, from the paper to the summary report"));
    const [layout, setLayout] = useState<FigureDraft['layout']>('architecture');
    const [palette, setPalette] = useState<FigureDraft['palette']>('blue');
    const [svg, setSvg] = useState('');
    const [showSource, setShowSource] = useState(false);
    const [isInserting, setIsInserting] = useState(false);
    const [inserted, setInserted] = useState(false);

    useEffect(() => {
        if (state.result?.svg) {
            setSvg(state.result.svg);
            setInserted(false);
        }
    }, [state.result]);

    const previewUrl = useMemo(
        () => (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : ''),
        [svg]
    );

    const download = () => {
        if (!svg || !state.result) {
            return;
        }
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filenameFromTitle(state.result.title);
        anchor.click();
        URL.revokeObjectURL(url);
    };

    const insert = async () => {
        if (!svg || !state.result) {
            return;
        }
        setIsInserting(true);
        try {
            const file = new File([svg], filenameFromTitle(state.result.title), {
                type: 'image/svg+xml',
            });
            await onInsert(file);
            setInserted(true);
        } finally {
            setIsInserting(false);
        }
    };

    return (
        <div className="flex h-full flex-col bg-canvas-accent">
            <PanelHeader
                title={t("Technical Figure Assistant")}
                description={t("Creates an editable technical SVG and inserts it straight into the LaTeX project.")}
            />
            <MockNotice>{t("The mock builds the SVG from a local template without calling an image model. The output can still be downloaded, edited and really compiled.")}</MockNotice>

            <div className="scrollbar-slim flex-1 overflow-y-auto p-3">
                <div className="rounded-xl border border-line bg-surface p-3 shadow-soft">
                    <label className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-subtle" htmlFor="figure-prompt">{t("Figure description")}</label>
                    <textarea
                        id="figure-prompt"
                        value={prompt}
                        onChange={(event) => setPrompt(event.target.value)}
                        rows={3}
                        className="mt-1.5 w-full resize-none rounded-lg border border-line-strong bg-canvas px-3 py-2 text-[12px] leading-relaxed text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-[var(--brand-ring)]"
                        placeholder={t("E.g. a pipeline of paper upload, document parser, three reviewers and a report…")}
                    />

                    <div className="mt-3">
                        <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-subtle">{t("Layout")}</p>
                        <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                            {layoutOptions.map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => setLayout(option.value)}
                                    className={cn(
                                        'cursor-pointer rounded-lg border px-2 py-2 text-[10.5px] font-medium transition-colors',
                                        layout === option.value
                                            ? 'border-brand bg-brand-soft text-brand-soft-ink'
                                            : 'border-line bg-surface text-ink-muted hover:bg-surface-muted'
                                    )}
                                >
                                    {t(option.label)}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3">
                        <div>
                            <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-subtle">{t("Colour")}</p>
                            <div className="mt-1.5 flex gap-1.5">
                                {paletteOptions.map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() => setPalette(option.value)}
                                        title={t(option.label)}
                                        aria-label={t("Choose the {label} colour", { label: t(option.label) })}
                                        aria-pressed={palette === option.value}
                                        className={cn(
                                            'grid size-7 cursor-pointer place-items-center rounded-full border-2 transition-transform hover:scale-105',
                                            palette === option.value ? 'border-ink' : 'border-transparent'
                                        )}
                                    >
                                        <span className={cn('size-4 rounded-full', option.swatch)} />
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => onGenerate(prompt, { layout, palette })}
                            disabled={state.status === 'running' || !prompt.trim()}
                            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-brand px-3 text-[11.5px] font-semibold text-brand-ink shadow-soft hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-55"
                        >
                            {state.status === 'running' ? (
                                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                            ) : (
                                <WandSparkles className="size-3.5" aria-hidden />
                            )}
                            {state.status === 'running' ? t("Creating…") : t("Create figure")}
                        </button>
                    </div>
                </div>

                <ErrorBanner message={state.error} />

                {!state.result && state.status !== 'running' && !state.error && (
                    <EmptyPanel
                        icon={Shapes}
                        title={t("No figure draft yet")}
                        description={t("Choose a layout and colours, then create an SVG to preview, edit its source or insert into the paper.")}
                    />
                )}

                {state.result && svg && (
                    <section className="mt-3 overflow-hidden rounded-xl border border-line bg-surface shadow-soft">
                        <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
                            <div className="min-w-0">
                                <p className="truncate text-[12px] font-semibold text-ink">{state.result.title}</p>
                                <p className="mt-0.5 text-[10px] text-ink-subtle">{t("SVG · 800 × 460 · editable")}</p>
                            </div>
                            <div className="flex gap-1">
                                <button
                                    type="button"
                                    onClick={() => setShowSource((current) => !current)}
                                    title={t("Edit the SVG source")}
                                    className={cn(
                                        'grid size-8 cursor-pointer place-items-center rounded-lg transition-colors',
                                        showSource ? 'bg-brand-soft text-brand' : 'text-ink-muted hover:bg-surface-muted'
                                    )}
                                >
                                    <Braces className="size-4" aria-hidden />
                                </button>
                                <button
                                    type="button"
                                    onClick={download}
                                    title={t("Download SVG")}
                                    className="grid size-8 cursor-pointer place-items-center rounded-lg text-ink-muted hover:bg-surface-muted"
                                >
                                    <Download className="size-4" aria-hidden />
                                </button>
                            </div>
                        </div>

                        <div className="bg-white p-2">
                            {/* SVG is generated locally and rendered as an image, not injected into the DOM. */}
                            <Image
                                src={previewUrl}
                                alt={state.result.title}
                                width={800}
                                height={460}
                                unoptimized
                                className="h-auto w-full rounded"
                            />
                        </div>

                        {showSource && (
                            <div className="border-t border-line p-3">
                                <label htmlFor="svg-source" className="text-[10px] font-semibold uppercase tracking-wide text-ink-subtle">{t("SVG source")}</label>
                                <textarea
                                    id="svg-source"
                                    value={svg}
                                    onChange={(event) => {
                                        setSvg(event.target.value);
                                        setInserted(false);
                                    }}
                                    rows={9}
                                    spellCheck={false}
                                    className="scrollbar-slim mt-1.5 w-full resize-y rounded-lg border border-line-strong bg-viewer px-3 py-2 font-mono text-[10px] leading-relaxed text-white/90 outline-none focus:border-brand"
                                />
                            </div>
                        )}

                        <div className="flex items-center gap-2 border-t border-line p-3">
                            <button
                                type="button"
                                onClick={insert}
                                disabled={isInserting}
                                className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand px-3 text-[11.5px] font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-55"
                            >
                                {isInserting ? (
                                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                                ) : (
                                    <ImagePlus className="size-3.5" aria-hidden />
                                )}
                                {isInserting ? t("Inserting…") : inserted ? t("Inserted · insert again") : t("Insert into the paper")}
                            </button>
                            <button
                                type="button"
                                onClick={download}
                                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-[11px] font-medium text-ink hover:bg-surface-muted"
                            >
                                <Download className="size-3.5" aria-hidden />{t("Download")}</button>
                        </div>
                    </section>
                )}
            </div>
        </div>
    );
}
