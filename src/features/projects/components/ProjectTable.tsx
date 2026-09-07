"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
    ArrowUpRight,
    Copy,
    FileText,
    FolderOpen,
    MoreHorizontal,
    Pencil,
    Search,
    Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { formatRelativeTime } from "@/lib/format";
import { IProject } from "../types/project.type";

interface ProjectTableProps {
    projects: IProject[];
    loading: boolean;
    canManage: boolean;
    onDelete: (id: string) => void;
    onRename: (id: string, title: string) => void;
    onClone: (id: string) => void;
    onCreateProject?: () => void;
    /** True when the empty list is the result of a search, not an empty account. */
    isFiltered?: boolean;
}

export const ProjectTable = ({
    projects = [],
    loading,
    canManage,
    onDelete,
    onRename,
    onClone,
    onCreateProject,
    isFiltered = false,
}: ProjectTableProps) => {
    const router = useRouter();
    const [renamingId, setRenamingId] = useState<string | null>(null);

    const openProject = (id: string) => router.push(`/editor/${id}`);

    return (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-soft">
            {/* Rule 71: the table scrolls inside its own box rather than pushing the page sideways. */}
            <div className="scrollbar-slim w-full overflow-x-auto">
            <table className="w-full min-w-[520px] text-left">
                <thead>
                    <tr className="border-b border-line bg-surface-muted/60 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-subtle">
                        <th scope="col" className="px-6 py-3.5">Tên tài liệu</th>
                        <th scope="col" className="hidden px-6 py-3.5 sm:table-cell">Chủ sở hữu</th>
                        <th scope="col" className="hidden px-6 py-3.5 md:table-cell">Sửa lần cuối</th>
                        <th scope="col" className="px-6 py-3.5 text-right">
                            <span className="sr-only">Hành động</span>
                        </th>
                    </tr>
                </thead>

                <tbody className="divide-y divide-line">
                    {loading
                        ? Array.from({ length: 4 }).map((_, index) => (
                              <tr key={index} className="animate-shimmer">
                                  <td className="px-6 py-4">
                                      <div className="flex items-center gap-3">
                                          <span className="size-9 rounded-lg bg-surface-muted" />
                                          <span className="h-3.5 w-48 rounded-full bg-surface-muted" />
                                      </div>
                                  </td>
                                  <td className="hidden px-6 py-4 sm:table-cell">
                                      <span className="block h-3 w-16 rounded-full bg-surface-muted" />
                                  </td>
                                  <td className="hidden px-6 py-4 md:table-cell">
                                      <span className="block h-3 w-24 rounded-full bg-surface-muted" />
                                  </td>
                                  <td className="px-6 py-4" />
                              </tr>
                          ))
                        : projects.map((project) => (
                              <tr
                                  key={project.id}
                                  onClick={() => renamingId !== project.id && openProject(project.id)}
                                  className="group cursor-pointer transition-colors hover:bg-surface-muted/60"
                              >
                                  <td className="px-6 py-4">
                                      <div className="flex items-center gap-3">
                                          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-surface-muted text-ink-subtle transition-colors group-hover:border-brand-line group-hover:bg-brand-soft group-hover:text-brand">
                                              <FileText className="size-[18px]" aria-hidden />
                                          </span>

                                          <div className="min-w-0 flex-1">
                                              {renamingId === project.id ? (
                                                  <RenameField
                                                      initialValue={project.title}
                                                      onSubmit={(value) => {
                                                          setRenamingId(null);
                                                          onRename(project.id, value);
                                                      }}
                                                      onCancel={() => setRenamingId(null)}
                                                  />
                                              ) : (
                                                  <>
                                                      <p className="truncate text-sm font-medium text-ink transition-colors group-hover:text-brand">
                                                          {project.title || "Tài liệu chưa đặt tên"}
                                                      </p>
                                                      <p className="mt-0.5 text-xs text-ink-subtle md:hidden">
                                                          {formatRelativeTime(project.lastModified)}
                                                      </p>
                                                  </>
                                              )}
                                          </div>
                                      </div>
                                  </td>

                                  <td className="hidden px-6 py-4 text-sm text-ink-muted sm:table-cell">
                                      Bạn
                                  </td>

                                  <td className="hidden px-6 py-4 text-sm text-ink-muted md:table-cell">
                                      {formatRelativeTime(project.lastModified)}
                                  </td>

                                  <td className="px-6 py-4">
                                      <div className="flex items-center justify-end gap-1">
                                          <button
                                              type="button"
                                              onClick={(event) => {
                                                  event.stopPropagation();
                                                  openProject(project.id);
                                              }}
                                              aria-label={`Mở ${project.title}`}
                                              title="Mở trong trình soạn thảo"
                                              className="grid size-8 cursor-pointer place-items-center rounded-lg text-ink-subtle opacity-0 transition-all hover:bg-surface hover:text-ink focus:opacity-100 group-hover:opacity-100"
                                          >
                                              <ArrowUpRight className="size-[18px]" aria-hidden />
                                          </button>

                                          {canManage && (
                                              <RowMenu
                                                  title={project.title}
                                                  onRename={() => setRenamingId(project.id)}
                                                  onClone={() => onClone(project.id)}
                                                  onDelete={() => onDelete(project.id)}
                                              />
                                          )}
                                      </div>
                                  </td>
                              </tr>
                          ))}
                </tbody>
            </table>
            </div>

            {!loading && projects.length === 0 && (
                <div className="flex flex-col items-center px-6 py-20 text-center">
                    <span className="grid size-14 place-items-center rounded-2xl border border-line bg-surface-muted text-ink-subtle">
                        {isFiltered ? (
                            <Search className="size-6" aria-hidden />
                        ) : (
                            <FolderOpen className="size-6" aria-hidden />
                        )}
                    </span>

                    <p className="mt-4 text-sm font-semibold text-ink">
                        {isFiltered ? "Không có dự án nào khớp" : "Chưa có dự án nào"}
                    </p>
                    <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-ink-muted">
                        {isFiltered
                            ? "Thử từ khoá khác, hoặc xoá ô tìm kiếm để xem tất cả."
                            : "Tạo tài liệu đầu tiên và nó sẽ xuất hiện ở đây."}
                    </p>

                    {!isFiltered && onCreateProject && (
                        <Button onClick={onCreateProject} className="mt-5">
                            Tạo dự án
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
};

function RowMenu({
    title,
    onRename,
    onClone,
    onDelete,
}: {
    title: string;
    onRename: () => void;
    onClone: () => void;
    onDelete: () => void;
}) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) {
            return;
        }

        const handlePointerDown = (event: MouseEvent) => {
            if (!ref.current?.contains(event.target as Node)) {
                setOpen(false);
            }
        };

        document.addEventListener("mousedown", handlePointerDown);
        return () => document.removeEventListener("mousedown", handlePointerDown);
    }, [open]);

    return (
        <div className="relative" ref={ref} onClick={(event) => event.stopPropagation()}>
            <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-label={`Tuỳ chọn cho ${title}`}
                aria-expanded={open}
                className={cn(
                    "grid size-8 cursor-pointer place-items-center rounded-lg text-ink-subtle transition-all hover:bg-surface hover:text-ink",
                    open ? "opacity-100" : "opacity-0 focus:opacity-100 group-hover:opacity-100"
                )}
            >
                <MoreHorizontal className="size-[18px]" aria-hidden />
            </button>

            {open && (
                <div
                    role="menu"
                    className="absolute right-0 top-full z-[var(--z-dropdown)] mt-1 w-44 animate-fade-in overflow-hidden rounded-xl border border-line bg-surface-raised py-1 shadow-pop"
                >
                    <MenuItem
                        icon={Pencil}
                        onClick={() => {
                            setOpen(false);
                            onRename();
                        }}
                    >
                        Đổi tên
                    </MenuItem>
                    <MenuItem
                        icon={Copy}
                        onClick={() => {
                            setOpen(false);
                            onClone();
                        }}
                    >
                        Nhân bản
                    </MenuItem>
                    <MenuItem
                        icon={Trash2}
                        tone="danger"
                        onClick={() => {
                            setOpen(false);
                            onDelete();
                        }}
                    >
                        Xoá
                    </MenuItem>
                </div>
            )}
        </div>
    );
}

function MenuItem({
    icon: Icon,
    children,
    onClick,
    tone = "default",
}: {
    icon: typeof Pencil;
    children: React.ReactNode;
    onClick: () => void;
    tone?: "default" | "danger";
}) {
    return (
        <button
            type="button"
            role="menuitem"
            onClick={onClick}
            className={cn(
                "flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-[13px] font-medium transition-colors",
                tone === "danger"
                    ? "text-danger-ink hover:bg-danger-soft"
                    : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            )}
        >
            <Icon className="size-4" aria-hidden />
            {children}
        </button>
    );
}

function RenameField({
    initialValue,
    onSubmit,
    onCancel,
}: {
    initialValue: string;
    onSubmit: (value: string) => void;
    onCancel: () => void;
}) {
    const [value, setValue] = useState(initialValue);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
    }, []);

    const commit = () => {
        const trimmed = value.trim();
        if (!trimmed || trimmed === initialValue) {
            onCancel();
            return;
        }
        onSubmit(trimmed);
    };

    return (
        <input
            ref={inputRef}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onClick={(event) => event.stopPropagation()}
            onBlur={commit}
            onKeyDown={(event) => {
                if (event.key === "Enter") {
                    event.preventDefault();
                    commit();
                }
                if (event.key === "Escape") {
                    event.preventDefault();
                    onCancel();
                }
            }}
            className="w-full max-w-sm rounded-md border border-brand bg-surface px-2 py-1 text-sm text-ink outline-none focus:ring-2 focus:ring-[var(--brand-ring)]"
        />
    );
}
