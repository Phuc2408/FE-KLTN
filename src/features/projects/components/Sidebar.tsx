"use client";

import { Archive, FolderOpen, Plus, Tag, Trash2, Users } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

const NAV_ITEMS = [
    { icon: FolderOpen, label: "All projects", active: true },
    { icon: Users, label: "Shared with you", active: false },
    { icon: Archive, label: "Archived projects", active: false },
    { icon: Trash2, label: "Trashed projects", active: false },
];

export const Sidebar = ({ onCreateProject }: { onCreateProject: () => void }) => (
    <aside className="fixed left-0 top-0 z-[var(--z-sidebar)] hidden h-dvh w-64 flex-col border-r border-chrome-line bg-chrome lg:flex">
        {/* Same lockup and 80px chrome band the lab site opens with. */}
        <div className="flex h-20 items-center border-b border-chrome-line px-5">
            <Logo subtitle="Projects" />
        </div>

        <div className="px-4 py-6">
            <Button onClick={onCreateProject} size="lg" fullWidth>
                <Plus className="size-4" aria-hidden />
                New project
            </Button>
        </div>

        <nav className="flex-1 space-y-0.5 px-3">
            {NAV_ITEMS.map(({ icon: Icon, label, active }) => (
                <a
                    key={label}
                    href="#"
                    aria-current={active ? "page" : undefined}
                    className={cn(
                        "flex items-center gap-3 rounded px-3 py-2.5 text-[13.5px] transition-colors",
                        active
                            ? "bg-brand-soft font-bold text-brand-soft-ink"
                            : "font-medium text-chrome-ink hover:bg-canvas-accent hover:text-brand"
                    )}
                >
                    <Icon
                        className={cn("size-[18px]", active ? "text-brand" : "text-ink-subtle")}
                        aria-hidden
                    />
                    {label}
                </a>
            ))}
        </nav>

        <div className="border-t border-chrome-line p-4">
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-subtle">
                Organise
            </p>
            <button
                type="button"
                className="flex w-full cursor-pointer items-center gap-3 rounded px-3 py-2 text-[13.5px] font-medium text-chrome-ink transition-colors hover:bg-canvas-accent hover:text-brand"
            >
                <Tag className="size-[18px] text-ink-subtle" aria-hidden />
                New tag
                <Plus className="ml-auto size-3.5" aria-hidden />
            </button>
        </div>
    </aside>
);
