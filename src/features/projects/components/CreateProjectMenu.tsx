"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, FilePlus2, FileArchive, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";

interface CreateProjectMenuProps {
    onCreateBlank: () => void;
    onImportZip: () => void;
    busy?: boolean;
    compact?: boolean;
    /** Just the plus sign, for the folded sidebar; the name stays for screen readers and as a tooltip. */
    iconOnly?: boolean;
}

export function CreateProjectMenu({ onCreateBlank, onImportZip, busy = false, compact = false, iconOnly = false }: CreateProjectMenuProps) {
    const { t } = useT();
    const [open, setOpen] = useState(false);
    const menuId = useId();
    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        menuRef.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus();
        const closeOutside = (event: PointerEvent) => {
            if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener("pointerdown", closeOutside);
        return () => document.removeEventListener("pointerdown", closeOutside);
    }, [open]);

    const choose = (action: () => void) => {
        setOpen(false);
        triggerRef.current?.focus();
        action();
    };

    return (
        <div ref={containerRef} className="relative" onKeyDown={(event) => {
            if (busy) return;
            if (event.key === "Escape") {
                setOpen(false);
                triggerRef.current?.focus();
            } else if (event.key === "Tab") {
                triggerRef.current?.focus();
                setOpen(false);
            } else if (["ArrowDown", "ArrowUp", t("Home"), t("End")].includes(event.key)) {
                event.preventDefault();
                if (!open) {
                    setOpen(true);
                    return;
                }
                const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? []);
                const current = items.indexOf(document.activeElement as HTMLButtonElement);
                const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
                    : (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
                items[next]?.focus();
            }
        }}>
            <Button
                ref={triggerRef}
                type="button"
                size={compact ? "sm" : "lg"}
                fullWidth={!compact}
                title={iconOnly ? t("New project") : undefined}
                loading={busy}
                aria-haspopup="menu"
                aria-expanded={open && !busy}
                aria-controls={open && !busy ? menuId : undefined}
                onClick={() => setOpen((current) => !current)}
                // The folded rail leaves the large button 56px, which its 24px padding would squeeze the plus out of.
                className={compact ? "h-9" : iconOnly ? "px-0!" : undefined}
            >
                {!busy && <Plus className={cn("shrink-0", iconOnly ? "size-5" : "size-4")} aria-hidden />}
                <span className={iconOnly ? "sr-only" : compact ? "sr-only sm:not-sr-only" : undefined}>{busy ? t("Creating…") : t("New project")}</span>
                {!iconOnly && <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />}
            </Button>

            {open && !busy && (
                <div ref={menuRef} id={menuId} role="menu" aria-label={t("New project")}
                    className={cn("absolute top-full z-[var(--z-dropdown)] mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-line-strong bg-surface-raised p-1.5 shadow-pop", compact ? "right-0" : "left-0")}>
                    <button type="button" role="menuitem" onClick={() => choose(onCreateBlank)}
                        className="flex w-full cursor-pointer items-start gap-3 rounded-lg px-3 py-3 text-left text-ink outline-none hover:bg-canvas-accent focus-visible:bg-canvas-accent">
                        <FilePlus2 className="mt-0.5 size-[18px] shrink-0 text-brand" aria-hidden />
                        <span><span className="block text-sm font-semibold">{t("Blank project")}</span>
                            <span className="mt-0.5 block text-xs text-ink-muted">{t("Start from a new main.tex file")}</span></span>
                    </button>
                    <button type="button" role="menuitem" onClick={() => choose(onImportZip)}
                        className="flex w-full cursor-pointer items-start gap-3 rounded-lg px-3 py-3 text-left text-ink outline-none hover:bg-canvas-accent focus-visible:bg-canvas-accent">
                        <FileArchive className="mt-0.5 size-[18px] shrink-0 text-brand" aria-hidden />
                        <span><span className="block text-sm font-semibold">{t("Import a ZIP file")}</span>
                            <span className="mt-0.5 block text-xs text-ink-muted">{t("Upload an existing LaTeX project")}</span></span>
                    </button>
                </div>
            )}
        </div>
    );
}
