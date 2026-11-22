"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
    ArrowUpRight,
    Archive,
    Copy,
    FileText,
    FolderOpen,
    GraduationCap,
    Pencil,
    RotateCcw,
    Search,
    Trash2,
    UserRoundPlus,
} from "lucide-react";
import { EmptyTableHeader } from "@/components/ui/EmptyTableHeader";
import { formatRelativeTime } from "@/lib/format";
import type { PaperLink } from "@/features/conferences/types/conference.type";
import { IProject, ProjectView } from "../types/project.type";
import { msg, useT } from "@/lib/i18n";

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
    /** True when the empty list is the result of a search, not an empty account. */
    isFiltered?: boolean;
    emptyTitle?: string;
    emptyDescription?: string;
    view: ProjectView;
    /** Projects that are conference papers, by project id. */
    paperLinks?: Map<string, PaperLink>;
    /** The table's foot inside the card, such as its pagination. */
    footer?: ReactNode;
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
    isFiltered = false,
    emptyTitle = msg("No projects yet"),
    emptyDescription = msg("Create your first document and it will appear here."),
    view,
    paperLinks,
    footer,
}: ProjectTableProps) => {
    const { t } = useT();
    const router = useRouter();
    const [renamingId, setRenamingId] = useState<string | null>(null);

    const openProject = (id: string) => router.push(`/editor/${id}`);

    return (
        // A container, because the sidebar makes the viewport a poor guide to the room this has.
        <div className="@container animate-fade-in overflow-hidden rounded-xl border border-line-strong bg-surface shadow-sm">
            {/* Rule 71: the table scrolls inside its own box rather than pushing the page sideways.
                `relative` also holds the sr-only column label in, which would otherwise widen the page.
                With no projects to list, the heading band and its rule stay, without the column names. */}
            {(loading || projects.length > 0) && (
            <div className="scrollbar-slim relative w-full overflow-x-auto">
            <table className="w-full min-w-[520px] text-left">
                <thead>
                    {/* A light slate heading, and a light slate row under the pointer, as in every table. */}
                    <tr className="border-b border-chrome-line bg-band text-[11px] font-semibold uppercase tracking-wider text-chrome-ink">
                        {/* The title takes whatever is left; fixed inner widths keep the other
                            columns from shifting between pages of different content. */}
                        <th scope="col" className="w-full px-6 py-3.5">{t("Name")}</th>
                        <th scope="col" className="hidden px-6 py-3.5 @4xl:table-cell">
                            <span className="block w-28">{t("Owner")}</span>
                        </th>
                        <th scope="col" className="hidden px-6 py-3.5 @2xl:table-cell">
                            <span className="block w-28">{t("Last modified")}</span>
                        </th>
                        {/* Sized for the most buttons any view shows (six 32px buttons, 4px gaps).
                            Sized to its content, it would be wider on "All" than on the other tabs
                            and shift every column when switching. */}
                        <th scope="col" className="px-6 py-3.5 text-right">
                            <span className="block w-53">
                                <span className="sr-only">{t("Actions")}</span>
                            </span>
                        </th>
                    </tr>
                </thead>

                <tbody className="divide-y divide-chrome-line">
                    {loading
                        ? Array.from({ length: 4 }).map((_, index) => (
                              <tr key={index} className="animate-shimmer">
                                  <td className="px-6 py-4">
                                      <div className="flex items-center gap-3">
                                          <span className="size-9 rounded-lg bg-workspace" />
                                          <span className="h-3.5 w-48 rounded-full bg-workspace" />
                                      </div>
                                  </td>
                                  <td className="hidden px-6 py-4 @4xl:table-cell">
                                      <span className="block h-3 w-16 rounded-full bg-workspace" />
                                  </td>
                                  <td className="hidden px-6 py-4 @2xl:table-cell">
                                      <span className="block h-3 w-24 rounded-full bg-workspace" />
                                  </td>
                                  <td className="px-6 py-4" />
                              </tr>
                          ))
                        : projects.map((project) => {
                              const isOwner = project.access !== 'shared';
                              const canManageProject = canManage && isOwner;
                              const canOpen = view !== 'trashed';
                              const owner = project.ownerName || (project.access === 'shared' ? t("Someone else") : t("You"));
                              const modified = formatRelativeTime(project.lastModified);
                              const paper = paperLinks?.get(project.id);

                              return (
                              <tr
                                  key={project.id}
                                  onClick={() => canOpen && renamingId !== project.id && openProject(project.id)}
                                  className={`group transition-colors hover:bg-row-highlight ${canOpen ? 'cursor-pointer' : ''}`}
                              >
                                  {/* The bar marks a row that opens on click, which a trashed one does not. */}
                                  {/* max-w-0 stops a long title stretching the table, which `truncate` alone cannot do in a table cell. */}
                                  <td className={`max-w-0 px-6 py-4 ${canOpen ? 'group-hover:shadow-[inset_3px_0_0_var(--brand)]' : ''}`}>
                                      <div className="flex items-center gap-3">
                                          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-chrome-line bg-band text-ink-subtle transition-colors group-hover:border-brand-line group-hover:bg-brand-soft group-hover:text-brand">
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
                                                      <p
                                                          title={project.title}
                                                          className="truncate text-sm font-medium text-ink transition-colors group-hover:text-brand"
                                                      >
                                                          {project.title || t("Untitled document")}
                                                      </p>
                                                      {paper && (
                                                          <p
                                                              title={t("Paper of {groupName} at {conferenceName}", { groupName: paper.groupName, conferenceName: paper.conferenceName })}
                                                              className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-ink-subtle"
                                                          >
                                                              <GraduationCap className="size-3.5 shrink-0" aria-hidden />
                                                              <span className="truncate">{paper.conferenceName}</span>
                                                          </p>
                                                      )}
                                                      {/* Carries the columns that are hidden for lack of room. */}
                                                      <p className="mt-0.5 truncate text-xs text-ink-subtle @4xl:hidden">
                                                          {owner}
                                                          <span className="@2xl:hidden"> · {modified}</span>
                                                      </p>
                                                  </>
                                              )}
                                          </div>
                                      </div>
                                  </td>

                                  <td className="hidden px-6 py-4 text-sm text-ink-muted @4xl:table-cell">
                                      <span title={owner} className="block w-28 truncate">{owner}</span>
                                  </td>

                                  <td className="hidden px-6 py-4 text-sm text-ink-muted @2xl:table-cell">
                                      <span className="block w-28 truncate">{modified}</span>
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
                                              aria-label={t("Open {title}", { title: project.title })}
                                              title={t("Open in the editor")}
                                              className="grid size-8 cursor-pointer place-items-center rounded text-ink-subtle transition-colors hover:bg-brand-soft hover:text-brand"
                                          >
                                              <ArrowUpRight className="size-[18px]" aria-hidden />
                                          </button>
                                          )}

                                          {isOwner && view === 'all' && onShare && (
                                              <ActionButton
                                                  label={t("Share {title}", { title: project.title })}
                                                  icon={UserRoundPlus}
                                                  onClick={() => onShare(project)}
                                              />
                                          )}

                                          {canManage && view === 'all' && (
                                              <ActionButton
                                                  label={t("Duplicate {title}", { title: project.title })}
                                                  icon={Copy}
                                                  onClick={() => onClone(project.id)}
                                              />
                                          )}

                                          {canManageProject && view === 'all' && (
                                              <>
                                                  <ActionButton
                                                      label={t("Rename {title}", { title: project.title })}
                                                      icon={Pencil}
                                                      onClick={() => setRenamingId(project.id)}
                                                  />
                                                  <ActionButton
                                                      label={t("Archive {title}", { title: project.title })}
                                                      icon={Archive}
                                                      onClick={() => onArchive(project.id)}
                                                  />
                                                  <ActionButton
                                                      label={t("Move {title} to the trash", { title: project.title })}
                                                      icon={Trash2}
                                                      tone="danger"
                                                      onClick={() => onTrash(project.id)}
                                                  />
                                              </>
                                          )}

                                          {canManageProject && view === 'archived' && (
                                              <>
                                                  <ActionButton
                                                      label={t("Restore {title}", { title: project.title })}
                                                      icon={RotateCcw}
                                                      onClick={() => onRestore(project.id)}
                                                  />
                                                  <ActionButton
                                                      label={t("Move {title} to the trash", { title: project.title })}
                                                      icon={Trash2}
                                                      tone="danger"
                                                      onClick={() => onTrash(project.id)}
                                                  />
                                              </>
                                          )}

                                          {canManageProject && view === 'trashed' && (
                                              <>
                                                  <ActionButton
                                                      label={t("Restore {title}", { title: project.title })}
                                                      icon={RotateCcw}
                                                      onClick={() => onRestore(project.id)}
                                                  />
                                                  <ActionButton
                                                      label={t("Delete {title} permanently", { title: project.title })}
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
            )}

            {!loading && projects.length === 0 && <EmptyTableHeader />}
            {!loading && projects.length === 0 && (
                <div className="flex flex-col items-center px-6 py-20 text-center">
                    <span className="grid size-14 place-items-center rounded-xl border border-chrome-line bg-band text-ink-subtle">
                        {isFiltered ? (
                            <Search className="size-6" aria-hidden />
                        ) : (
                            <FolderOpen className="size-6" aria-hidden />
                        )}
                    </span>

                    <p className="mt-4 text-sm font-semibold text-ink">
                        {isFiltered ? t("No projects match") : t(emptyTitle)}
                    </p>
                    {/* Two lines reserved: the views' descriptions wrap differently, and the box
                        should be the same height on every empty tab. */}
                    <p className="mt-1.5 min-h-[2lh] max-w-xs text-[13px] leading-relaxed text-ink-muted">
                        {isFiltered
                            ? t("Try another search, or clear it to see them all.")
                            : t(emptyDescription)}
                    </p>

                </div>
            )}
            {footer}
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
