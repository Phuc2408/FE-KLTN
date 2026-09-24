"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
    ArrowUpRight,
    Archive,
    Copy,
    FileText,
    FolderOpen,
    Pencil,
    RotateCcw,
    Search,
    Trash2,
    UserRoundPlus,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { formatRelativeTime } from "@/lib/format";
import { IProject, ProjectView } from "../types/project.type";

interface ProjectTableProps {
    projects: IProject[];
    loading: boolean;
    canManage: boolean;
    onDelete: (id: string) => void;
    onRename: (id: string, title: string) => void;
    onClone: (id: string) => void;
    onArchive: (id: string) => void;
    onTrash: (id: string) => void;
    onRestore: (id: string) => void;
    onShare?: (project: IProject) => void;
    onCreateProject?: () => void;
    /** True when the empty list is the result of a search, not an empty account. */
    isFiltered?: boolean;
    emptyTitle?: string;
    emptyDescription?: string;
    showCreateAction?: boolean;
    view: ProjectView;
}

export const ProjectTable = ({
    projects = [],
    loading,
    canManage,
    onDelete,
    onRename,
    onClone,
    onArchive,
    onTrash,
    onRestore,
    onShare,
    onCreateProject,
    isFiltered = false,
    emptyTitle = "Chưa có dự án nào",
    emptyDescription = "Tạo tài liệu đầu tiên và nó sẽ xuất hiện ở đây.",
    showCreateAction = true,
    view,
}: ProjectTableProps) => {
    const router = useRouter();
    const [renamingId, setRenamingId] = useState<string | null>(null);

    const openProject = (id: string) => router.push(`/editor/${id}`);

    return (
        <div className="animate-fade-in overflow-hidden rounded-xl border border-line-strong bg-surface shadow-sm">
            {/* Rule 71: the table scrolls inside its own box rather than pushing the page sideways. */}
            <div className="scrollbar-slim w-full overflow-x-auto">
            <table className="w-full min-w-[520px] text-left">
                <thead>
                    <tr className="border-b border-line bg-canvas-accent text-[11px] font-semibold uppercase tracking-[0.05em] text-ink-muted">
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
                                          <span className="size-9 rounded-lg bg-canvas-accent" />
                                          <span className="h-3.5 w-48 rounded-full bg-canvas-accent" />
                                      </div>
                                  </td>
                                  <td className="hidden px-6 py-4 sm:table-cell">
                                      <span className="block h-3 w-16 rounded-full bg-canvas-accent" />
                                  </td>
                                  <td className="hidden px-6 py-4 md:table-cell">
                                      <span className="block h-3 w-24 rounded-full bg-canvas-accent" />
                                  </td>
                                  <td className="px-6 py-4" />
                              </tr>
                          ))
                        : projects.map((project) => {
                              const isOwner = project.access !== 'shared';
                              const canManageProject = canManage && isOwner;
                              const canOpen = view !== 'trashed';

                              return (
                              <tr
                                  key={project.id}
                                  onClick={() => canOpen && renamingId !== project.id && openProject(project.id)}
                                  className={`group transition-colors hover:bg-canvas-accent ${canOpen ? 'cursor-pointer' : ''}`}
                              >
                                  <td className="px-6 py-4">
                                      <div className="flex items-center gap-3">
                                          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-canvas-accent text-ink-subtle transition-colors group-hover:border-brand-line group-hover:bg-brand-soft group-hover:text-brand">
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
                                      {project.ownerName || (project.access === 'shared' ? 'Người khác' : 'Bạn')}
                                  </td>

                                  <td className="hidden px-6 py-4 text-sm text-ink-muted md:table-cell">
                                      {formatRelativeTime(project.lastModified)}
                                  </td>

                                  <td className="px-6 py-4">
                                      <div className="flex items-center justify-end gap-1">
                                          {canOpen && (
                                          <button
                                              type="button"
                                              onClick={(event) => {
                                                  event.stopPropagation();
                                                  openProject(project.id);
                                              }}
                                              aria-label={`Mở ${project.title}`}
                                              title="Mở trong trình soạn thảo"
                                              className="grid size-8 cursor-pointer place-items-center rounded text-ink-subtle transition-colors hover:bg-brand-soft hover:text-brand"
                                          >
                                              <ArrowUpRight className="size-[18px]" aria-hidden />
                                          </button>
                                          )}

                                          {isOwner && view === 'all' && onShare && (
                                              <ActionButton
                                                  label={`Chia sẻ ${project.title}`}
                                                  icon={UserRoundPlus}
                                                  onClick={() => onShare(project)}
                                              />
                                          )}

                                          {canManage && view === 'all' && (
                                              <ActionButton
                                                  label={`Nhân bản ${project.title}`}
                                                  icon={Copy}
                                                  onClick={() => onClone(project.id)}
                                              />
                                          )}

                                          {canManageProject && view === 'all' && (
                                              <>
                                                  <ActionButton
                                                      label={`Đổi tên ${project.title}`}
                                                      icon={Pencil}
                                                      onClick={() => setRenamingId(project.id)}
                                                  />
                                                  <ActionButton
                                                      label={`Lưu trữ ${project.title}`}
                                                      icon={Archive}
                                                      onClick={() => onArchive(project.id)}
                                                  />
                                                  <ActionButton
                                                      label={`Chuyển ${project.title} vào thùng rác`}
                                                      icon={Trash2}
                                                      tone="danger"
                                                      onClick={() => onTrash(project.id)}
                                                  />
                                              </>
                                          )}

                                          {canManageProject && view === 'archived' && (
                                              <>
                                                  <ActionButton
                                                      label={`Khôi phục ${project.title}`}
                                                      icon={RotateCcw}
                                                      onClick={() => onRestore(project.id)}
                                                  />
                                                  <ActionButton
                                                      label={`Chuyển ${project.title} vào thùng rác`}
                                                      icon={Trash2}
                                                      tone="danger"
                                                      onClick={() => onTrash(project.id)}
                                                  />
                                              </>
                                          )}

                                          {canManageProject && view === 'trashed' && (
                                              <>
                                                  <ActionButton
                                                      label={`Khôi phục ${project.title}`}
                                                      icon={RotateCcw}
                                                      onClick={() => onRestore(project.id)}
                                                  />
                                                  <ActionButton
                                                      label={`Xoá vĩnh viễn ${project.title}`}
                                                      icon={Trash2}
                                                      tone="danger"
                                                      onClick={() => onDelete(project.id)}
                                                  />
                                              </>
                                          )}
                                      </div>
                                  </td>
                              </tr>
                              );
                          })}
                </tbody>
            </table>
            </div>

            {!loading && projects.length === 0 && (
                <div className="flex flex-col items-center px-6 py-20 text-center">
                    <span className="grid size-14 place-items-center rounded-xl border border-line bg-canvas-accent text-ink-subtle">
                        {isFiltered ? (
                            <Search className="size-6" aria-hidden />
                        ) : (
                            <FolderOpen className="size-6" aria-hidden />
                        )}
                    </span>

                    <p className="mt-4 text-sm font-semibold text-ink">
                        {isFiltered ? "Không có dự án nào khớp" : emptyTitle}
                    </p>
                    <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-ink-muted">
                        {isFiltered
                            ? "Thử từ khoá khác, hoặc xoá ô tìm kiếm để xem tất cả."
                            : emptyDescription}
                    </p>

                    {!isFiltered && showCreateAction && onCreateProject && (
                        <Button onClick={onCreateProject} className="mt-5">
                            Tạo dự án
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
};

function ActionButton({
    icon: Icon,
    label,
    onClick,
    tone = "default",
}: {
    icon: typeof Pencil;
    label: string;
    onClick: () => void;
    tone?: "default" | "danger";
}) {
    return (
        <button
            type="button"
            aria-label={label}
            title={label}
            onClick={(event) => {
                event.stopPropagation();
                onClick();
            }}
            className={tone === "danger"
                ? "grid size-8 cursor-pointer place-items-center rounded text-ink-subtle transition-colors hover:bg-danger-soft hover:text-danger-ink"
                : "grid size-8 cursor-pointer place-items-center rounded text-ink-subtle transition-colors hover:bg-brand-soft hover:text-brand"
            }
        >
            <Icon className="size-[17px]" aria-hidden />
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
            className="w-full max-w-sm rounded border border-brand bg-surface px-2 py-1 text-sm text-ink outline-none focus:ring-2 focus:ring-brand-line"
        />
    );
}
