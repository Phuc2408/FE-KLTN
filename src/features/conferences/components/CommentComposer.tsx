'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { COMMENT_IMAGE_TYPES, MAX_COMMENT_IMAGE_BYTES, MAX_COMMENT_IMAGES } from '../types/conference.type';

interface CommentComposerProps {
    onSave: (text: string, images: File[]) => Promise<void>;
    onCancel: () => void;
    className?: string;
}

/**
 * Popover body for a new pinned comment. Images come from the picker, from a
 * pasted screenshot (Ctrl+V) or from a drop onto the box.
 */
export function CommentComposer({ onSave, onCancel, className }: CommentComposerProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [text, setText] = useState('');
    const [images, setImages] = useState<File[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const previews = useMemo(() => images.map((image) => URL.createObjectURL(image)), [images]);
    useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

    const addImages = (files: File[]) => {
        const picked = files.filter((file) => COMMENT_IMAGE_TYPES.includes(file.type));
        if (picked.length === 0) {
            if (files.some((file) => file.type.startsWith('image/'))) {
                setError('Chỉ đính kèm được ảnh PNG, JPEG, GIF hoặc WebP.');
            }
            return;
        }

        const tooLarge = picked.find((file) => file.size > MAX_COMMENT_IMAGE_BYTES);
        if (tooLarge) {
            setError(`"${tooLarge.name}" lớn hơn ${MAX_COMMENT_IMAGE_BYTES / 1024 / 1024}MB.`);
            return;
        }

        const room = MAX_COMMENT_IMAGES - images.length;
        if (picked.length > room) {
            setError(`Mỗi góp ý đính kèm tối đa ${MAX_COMMENT_IMAGES} ảnh.`);
        } else {
            setError(null);
        }
        // Pasted screenshots are all called "image.png"; give each its own name.
        const named = picked.slice(0, Math.max(0, room)).map((file, index) =>
            file.name && file.name !== 'image.png'
                ? file
                : new File([file], `anh-${Date.now()}-${index + 1}.png`, { type: file.type })
        );
        setImages((current) => [...current, ...named]);
    };

    const canSave = (text.trim().length > 0 || images.length > 0) && !isSaving;

    const save = async () => {
        if (!canSave) return;

        setIsSaving(true);
        setError(null);
        try {
            await onSave(text.trim(), images);
        } catch (saveError) {
            setError(saveError instanceof Error ? saveError.message : 'Không lưu được góp ý.');
            setIsSaving(false);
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
                addImages(Array.from(event.dataTransfer.files));
            }}
            className={cn(
                'w-80 animate-fade-in rounded-xl border bg-surface-raised p-3 shadow-pop',
                isDragging ? 'border-brand ring-2 ring-brand-line' : 'border-line-strong',
                className
            )}
        >
            <textarea
                autoFocus
                value={text}
                onChange={(event) => setText(event.target.value)}
                onPaste={(event) => {
                    const files = Array.from(event.clipboardData.files);
                    if (files.some((file) => file.type.startsWith('image/'))) {
                        event.preventDefault();
                        addImages(files);
                    }
                }}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') onCancel();
                    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                        event.preventDefault();
                        void save();
                    }
                }}
                rows={3}
                placeholder="Góp ý cho đoạn này… (dán ảnh bằng Ctrl+V)"
                aria-label="Nội dung góp ý"
                className="w-full resize-none rounded-lg border border-line-strong bg-surface px-3 py-2 text-[13px] text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-line"
            />

            {images.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                    {images.map((image, index) => (
                        <span key={previews[index]} className="relative size-14 overflow-hidden rounded-lg border border-line">
                            {/* eslint-disable-next-line @next/next/no-img-element -- local blob: preview */}
                            <img src={previews[index]} alt={image.name} className="size-full object-cover" />
                            <button
                                type="button"
                                onClick={() => setImages((current) => current.filter((_, position) => position !== index))}
                                aria-label={`Bỏ ảnh ${image.name}`}
                                className="absolute right-0.5 top-0.5 grid size-5 cursor-pointer place-items-center rounded-full bg-black/60 text-white hover:bg-black/80"
                            >
                                <X className="size-3" aria-hidden />
                            </button>
                        </span>
                    ))}
                </div>
            )}

            {error && <p className="mt-1.5 text-xs text-danger-ink">{error}</p>}

            <input
                ref={fileInputRef}
                type="file"
                accept={COMMENT_IMAGE_TYPES.join(',')}
                multiple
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
                    disabled={images.length >= MAX_COMMENT_IMAGES}
                    title={`Đính kèm ảnh (tối đa ${MAX_COMMENT_IMAGES})`}
                    aria-label="Đính kèm ảnh"
                    className="mr-auto inline-flex h-8 cursor-pointer items-center gap-1.5 rounded px-2 text-[12.5px] font-medium text-ink-muted transition-colors hover:bg-canvas-accent hover:text-brand disabled:opacity-45"
                >
                    <ImagePlus className="size-4" aria-hidden />
                    Ảnh
                </button>
                <button
                    type="button"
                    onClick={onCancel}
                    className="h-8 cursor-pointer rounded px-3 text-[13px] font-medium text-ink-muted hover:bg-canvas-accent"
                >
                    Huỷ
                </button>
                <button
                    type="button"
                    onClick={() => void save()}
                    disabled={!canSave}
                    title="Ctrl+Enter"
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded bg-brand px-3 text-[13px] font-medium text-brand-ink hover:opacity-90 disabled:opacity-55"
                >
                    {isSaving && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                    Ghim góp ý
                </button>
            </div>
        </div>
    );
}
