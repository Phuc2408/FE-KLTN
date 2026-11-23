'use client';

import { useEffect, useState } from 'react';
import { Download, ImageOff, Loader2, X } from 'lucide-react';
import { conferenceService } from '../services/conference.service';
import type { CommentAttachment } from '../types/conference.type';
import { useT } from '@/lib/i18n';

/**
 * Object URLs per attachment, shared by every thumbnail and the lightbox so an
 * image is fetched once per page load. Attachments never change after upload,
 * so entries are kept for the life of the tab.
 */
const urlCache = new Map<string, Promise<string>>();

const attachmentUrl = (paperId: string, attachmentId: string) => {
    let url = urlCache.get(attachmentId);
    if (!url) {
        url = conferenceService
            .getAttachment(paperId, attachmentId)
            .then((blob) => URL.createObjectURL(blob));
        url.catch(() => urlCache.delete(attachmentId));
        urlCache.set(attachmentId, url);
    }
    return url;
};

function useAttachmentUrl(paperId: string, attachmentId: string) {
    const [state, setState] = useState<{ url: string | null; failed: boolean }>({ url: null, failed: false });

    useEffect(() => {
        let active = true;
        attachmentUrl(paperId, attachmentId)
            .then((url) => active && setState({ url, failed: false }))
            .catch(() => active && setState({ url: null, failed: true }));
        return () => {
            active = false;
        };
    }, [attachmentId, paperId]);

    return state;
}

export function CommentAttachments({
    paperId,
    attachments,
}: {
    paperId: string;
    attachments: CommentAttachment[];
}) {
    const [open, setOpen] = useState<CommentAttachment | null>(null);

    if (attachments.length === 0) {
        return null;
    }

    return (
        <>
            <div className="mt-2 flex flex-wrap gap-1.5">
                {attachments.map((attachment) => (
                    <Thumbnail
                        key={attachment.id}
                        paperId={paperId}
                        attachment={attachment}
                        onOpen={() => setOpen(attachment)}
                    />
                ))}
            </div>
            {open && <Lightbox paperId={paperId} attachment={open} onClose={() => setOpen(null)} />}
        </>
    );
}

function Thumbnail({
    paperId,
    attachment,
    onOpen,
}: {
    paperId: string;
    attachment: CommentAttachment;
    onOpen: () => void;
}) {
    const { t } = useT();
    const { url, failed } = useAttachmentUrl(paperId, attachment.id);

    return (
        <button
            type="button"
            onClick={onOpen}
            disabled={!url}
            title={attachment.name}
            aria-label={t("View image {name}", { name: attachment.name })}
            className="grid size-16 cursor-zoom-in place-items-center overflow-hidden rounded-lg border border-line bg-surface-muted transition-colors hover:border-brand disabled:cursor-default"
        >
            {url ? (
                // eslint-disable-next-line @next/next/no-img-element -- blob: URL, nothing for next/image to optimise
                <img src={url} alt={attachment.name} className="size-full object-cover" />
            ) : failed ? (
                <ImageOff className="size-4 text-ink-subtle" aria-hidden />
            ) : (
                <Loader2 className="size-4 animate-spin text-ink-subtle" aria-hidden />
            )}
        </button>
    );
}

function Lightbox({
    paperId,
    attachment,
    onClose,
}: {
    paperId: string;
    attachment: CommentAttachment;
    onClose: () => void;
}) {
    const { t } = useT();
    const { url } = useAttachmentUrl(paperId, attachment.id);

    useEffect(() => {
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [onClose]);

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={attachment.name}
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
            className="fixed inset-0 z-[var(--z-overlay)] flex flex-col items-center justify-center gap-3 bg-black/80 p-6 backdrop-blur-sm"
        >
            <div className="flex w-full max-w-5xl items-center justify-between gap-3 text-sm text-white/80">
                <span className="truncate">{attachment.name}</span>
                <span className="flex shrink-0 items-center gap-1">
                    {url && (
                        <a
                            href={url}
                            download={attachment.name}
                            aria-label={t("Download image")}
                            className="grid size-9 place-items-center rounded-full transition-colors hover:bg-white/10"
                        >
                            <Download className="size-4" aria-hidden />
                        </a>
                    )}
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t("Close")}
                        className="grid size-9 cursor-pointer place-items-center rounded-full transition-colors hover:bg-white/10"
                    >
                        <X className="size-5" aria-hidden />
                    </button>
                </span>
            </div>
            {url ? (
                // eslint-disable-next-line @next/next/no-img-element -- blob: URL, nothing for next/image to optimise
                <img
                    src={url}
                    alt={attachment.name}
                    className="max-h-[80vh] max-w-full rounded-lg bg-white object-contain shadow-pop"
                />
            ) : (
                <Loader2 className="size-7 animate-spin text-white/70" aria-hidden />
            )}
        </div>
    );
}
