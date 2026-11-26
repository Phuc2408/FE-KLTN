'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { COMMENT_IMAGE_TYPES, MAX_COMMENT_IMAGE_BYTES, MAX_COMMENT_IMAGES } from '../types/conference.type';
import { useT } from '@/lib/i18n';

interface CommentComposerProps {
    onSave: (text: string, images: File[]) => Promise<void>;
    onCancel: () => void;
    className?: string;
    quote?: string;
    page?: number;
    general?: boolean;
}

/**
 * Sidebar draft with quoted PDF context. Images come from the picker, from a
 * pasted screenshot (Ctrl+V) or from a drop onto the box.
 */
export function CommentComposer({ onSave, onCancel, className, quote, page, general = false }: CommentComposerProps) {
    const { t } = useT();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [text, setText] = useState('');
    const [images, setImages] = useState<File[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const savingRef = useRef(false);

    const previews = useMemo(() => images.map((image) => URL.createObjectURL(image)), [images]);
    useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

    const addImages = (files: File[]) => {
        const picked = files.filter((file) => COMMENT_IMAGE_TYPES.includes(file.type));
        if (picked.length === 0) {
            if (files.some((file) => file.type.startsWith('image/'))) {
                setError(t("Only PNG, JPEG, GIF or WebP images can be attached."));
            }
            return;
        }

        const tooLarge = picked.find((file) => file.size > MAX_COMMENT_IMAGE_BYTES);
        if (tooLarge) {
            setError(t("\"{name}\" is larger than {value} MB.", { name: tooLarge.name, value: MAX_COMMENT_IMAGE_BYTES / 1024 / 1024 }));
            return;
        }

        const room = MAX_COMMENT_IMAGES - images.length;
        if (picked.length > room) {
            setError(t("A comment can have at most {MAX_COMMENT_IMAGES} images.", { MAX_COMMENT_IMAGES }));
        } else {
            setError(null);
        }
        // Pasted screenshots are all called "image.png"; give each its own name.
        const named = picked
            .slice(0, Math.max(0, room))
            .map((file, index) =>
                file.name && file.name !== 'image.png'
                    ? file
                    : new File([file], `anh-${Date.now()}-${index + 1}.png`, { type: file.type }),
            );
        setImages((current) => [...current, ...named]);
    };

    const canSave = (text.trim().length > 0 || images.length > 0) && !isSaving;

    const save = async () => {
        if (!canSave || savingRef.current) return;
        savingRef.current = true;

        setIsSaving(true);
        setError(null);
        try {
            await onSave(text.trim(), images);
        } catch (saveError) {
            setError(saveError instanceof Error ? saveError.message : t("Could not save the comment."));
            setIsSaving(false);
            savingRef.current = false;
        }
    };

    return (
        <div
            onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(event) => {
                event.preventDefault();
                setIsDragging(false);
                if (!isSaving) addImages(Array.from(event.dataTransfer.files));
            }}
            className={cn(
                'w-full animate-fade-in rounded-xl border bg-surface-raised p-4 shadow-card',
                isDragging ? 'border-brand ring-2 ring-brand-line' : 'border-line-strong',
                className,
            )}
        >
            <div className="mb-3 flex items-center justify-between gap-2 text-[13px] font-semibold text-ink">
                <span>{general ? t("General feedback") : t("New comment")}</span>
                {page && <span className="text-xs font-normal text-ink-muted">{t("Page {page}", { page })}</span>}
            </div>
            {quote && (
                <blockquote
                    data-selection-quote
                    className="mb-3 max-h-28 overflow-y-auto rounded-r-lg border-l-2 border-amber-400 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-slate-700"
                >
                    {quote}
                </blockquote>
            )}
            <textarea
                autoFocus
                value={text}
                disabled={isSaving}
                onChange={(event) => setText(event.target.value)}
                onPaste={(event) => {
                    const files = Array.from(event.clipboardData.files);
                    if (files.some((file) => file.type.startsWith('image/'))) {
                        event.preventDefault();
                        addImages(files);
                    }
                }}
                onKeyDown={(event) => {
                    if (event.key === 'Escape' && !isSaving) onCancel();
                    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                        event.preventDefault();
                        void save();
                    }
                }}
                rows={3}
                placeholder={general ? t("Feedback on layout, formatting, structure or the whole paper…") : t("Comment on this passage… (paste images with Ctrl+V)")}
                aria-label={general ? t("General feedback text") : t("Comment text")}
                className="w-full resize-none rounded-lg border border-line-strong bg-surface px-3 py-2 text-[13px] text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-line"
            />

            {images.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                    {images.map((image, index) => (
                        <span
                            key={previews[index]}
                            className="relative size-14 overflow-hidden rounded-lg border border-line"
                        >
                            {/* eslint-disable-next-line @next/next/no-img-element -- local blob: preview */}
                            <img src={previews[index]} alt={image.name} className="size-full object-cover" />
                            <button
                                type="button"
                                onClick={() =>
                                    setImages((current) => current.filter((_, position) => position !== index))
                                }
                                disabled={isSaving}
                                aria-label={t("Remove image {name}", { name: image.name })}
                                className="absolute right-0.5 top-0.5 grid size-5 cursor-pointer place-items-center rounded-full bg-black/60 text-white hover:bg-black/80"
                            >
                                <X className="size-3" aria-hidden />
                            </button>
                        </span>
                    ))}
                </div>
            )}

            {error && (
                <p role="alert" className="mt-1.5 text-xs text-danger-ink">
                    {t(error)}
                </p>
            )}

            <input
                ref={fileInputRef}
                type="file"
                accept={COMMENT_IMAGE_TYPES.join(',')}
                multiple
                disabled={isSaving}
                className="hidden"
                onChange={(event) => {
                    addImages(Array.from(event.target.files ?? []));
                    event.target.value = '';
                }}
            />

            <div className="mt-2 flex items-center justify-end gap-2">
                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isSaving || images.length >= MAX_COMMENT_IMAGES}
                    title={t("Attach images (up to {MAX_COMMENT_IMAGES})", { MAX_COMMENT_IMAGES })}
                    aria-label={t("Attach images")}
                    className="mr-auto inline-flex h-8 cursor-pointer items-center gap-1.5 rounded px-2 text-[12.5px] font-medium text-ink-muted transition-colors hover:bg-canvas-accent hover:text-brand disabled:opacity-45"
                >
                    <ImagePlus className="size-4" aria-hidden />{t("Image")}</button>
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={isSaving}
                    className="h-8 cursor-pointer rounded px-3 text-[13px] font-medium text-ink-muted hover:bg-canvas-accent"
                >{t("Cancel")}</button>
                <button
                    type="button"
                    onClick={() => void save()}
                    disabled={!canSave}
                    title="Ctrl+Enter"
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded bg-brand px-3 text-[13px] font-medium text-brand-ink hover:opacity-90 disabled:opacity-55"
                >
                    {isSaving && <Loader2 className="size-3.5 animate-spin" aria-hidden />}{t("Post comment")}</button>
            </div>
        </div>
    );
}
