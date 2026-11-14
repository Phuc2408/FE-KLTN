"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FilePlus2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StatusMessage } from "@/components/ui/StatusMessage";
import { cn } from "@/lib/cn";
import { projectService } from "@/features/projects/services/project.service";
import type { IProject } from "@/features/projects/types/project.type";
import { conferenceService } from "../services/conference.service";
import type { Conference, ConferenceGroup } from "../types/conference.type";
import { conferenceErrorMessage } from "../utils/paper";
import { createProjectFromTemplate } from "../utils/project";
import { Modal } from "./Modal";

type Source = "template" | "zip" | "existing";
interface PreparedProject {
  id: string;
  mode: "template" | "zip";
  file?: File;
}

export function AddPaperDialog({
  conference,
  group,
  attachedProjectIds,
  onClose,
  onCreated,
}: {
  conference: Conference;
  group: ConferenceGroup;
  attachedProjectIds: string[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const router = useRouter();
  const hasTemplate = Boolean(conference.templateContent);
  const [mode, setMode] = useState<Source>(
    hasTemplate ? "template" : "existing",
  );
  const [projects, setProjects] = useState<IProject[] | null>(null);
  const [projectId, setProjectId] = useState("");
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [prepared, setPrepared] = useState<PreparedProject | null>(null);
  const [title, setTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const creationLock = useRef(false);

  useEffect(() => {
    if (mode !== "existing" || projects) return;
    let active = true;
    projectService
      .getAll("all")
      .then((response) => {
        if (active)
          setProjects(
            (response.projects ?? []).filter(
              (project) =>
                (project.status ?? "active") === "active" &&
                project.role !== "viewer" &&
                !attachedProjectIds.includes(project.id),
            ),
          );
      })
      .catch(() => {
        if (active) {
          setProjects([]);
          setError("Không tải được danh sách project.");
        }
      });
    return () => {
      active = false;
    };
  }, [attachedProjectIds, mode, projects]);

  const canSubmit =
    mode === "existing"
      ? Boolean(projectId)
      : mode === "zip"
        ? Boolean(zipFile)
        : Boolean(title.trim());
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (creationLock.current || !canSubmit) return;
    creationLock.current = true;
    setSubmitting(true);
    setError(null);
    try {
      let targetProjectId = projectId;
      if (mode !== "existing") {
        if (
          prepared?.mode === mode &&
          (mode !== "zip" || prepared.file === zipFile)
        ) {
          targetProjectId = prepared.id;
        } else {
          if (mode === "zip") {
            setProgress("Đang đọc tệp ZIP…");
            const { importProjectZip } =
              await import("@/features/projects/services/project-import.service");
            targetProjectId = (await importProjectZip(zipFile!, setProgress))
              .projectId;
          } else {
            targetProjectId = await createProjectFromTemplate(
              title,
              conference.templateContent,
            );
          }
          setPrepared({
            id: targetProjectId,
            mode,
            ...(mode === "zip" ? { file: zipFile! } : {}),
          });
        }
      }
      setProgress("Đang thêm bài vào nhóm…");
      await conferenceService.createPaper(conference.id, {
        projectId: targetProjectId,
        title:
          title.trim() ||
          (mode === "zip"
            ? zipFile!.name.replace(/\.zip$/i, "").trim()
            : (projects?.find((project) => project.id === projectId)?.title ??
              "")),
      });
      if (mode === "existing") onCreated();
      else router.push(`/editor/${targetProjectId}`);
    } catch (createError) {
      setError(conferenceErrorMessage(createError, "Không thêm được bài."));
    } finally {
      creationLock.current = false;
      setSubmitting(false);
      setProgress(null);
    }
  };

  const choices: { value: Source; label: string; description: string }[] = [
    ...(hasTemplate
      ? [
          {
            value: "template" as const,
            label: "Tạo project mới từ template",
            description: `Dùng template ${conference.templateName} của hội nghị.`,
          },
        ]
      : []),
    {
      value: "zip",
      label: "Nhập từ ZIP",
      description: "Đem project LaTeX từ máy tính vào nhóm và mở editor.",
    },
    {
      value: "existing",
      label: "Dùng project có sẵn",
      description: "Chọn một project trong dashboard của bạn.",
    },
  ];

  return (
    <Modal
      title="Thêm bài của nhóm"
      subtitle={`${group.name} · ${conference.name}`}
      icon={<FilePlus2 className="size-[18px]" aria-hidden />}
      onClose={onClose}
      busy={submitting}
    >
      <form
        onSubmit={submit}
        className="flex flex-col gap-4"
        aria-busy={submitting}
      >
        <fieldset
          disabled={submitting}
          className="grid gap-2 disabled:opacity-60"
        >
          <legend className="sr-only">Nguồn project</legend>
          {choices.map((choice) => (
            <label
              key={choice.value}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5",
                mode === choice.value
                  ? "border-brand bg-brand-soft/50"
                  : "border-line-strong",
              )}
            >
              <input
                type="radio"
                name="mode"
                checked={mode === choice.value}
                onChange={() => {
                  setMode(choice.value);
                  setError(null);
                }}
                className="mt-1 accent-[var(--color-brand)]"
              />
              <span>
                <span className="block text-[13px] font-semibold text-ink">
                  {choice.label}
                </span>
                <span className="block text-xs text-ink-muted">
                  {choice.description}
                </span>
              </span>
            </label>
          ))}
        </fieldset>

        {mode === "zip" && (
          <div className="flex flex-col gap-1.5">
            <Input
              label="Tệp ZIP"
              type="file"
              accept=".zip,application/zip,application/x-zip-compressed"
              required={!zipFile}
              disabled={submitting}
              onChange={(event) => {
                setZipFile(event.target.files?.[0] ?? null);
                setError(null);
              }}
              className="h-auto p-2 text-xs file:mr-3 file:cursor-pointer file:rounded file:border-0 file:bg-brand-soft file:px-3 file:py-2 file:font-semibold file:text-brand-soft-ink"
            />
            <p className="text-xs text-ink-muted">
              ZIP chứa mã nguồn LaTeX (.tex), tối đa 20 MB. Project nhập vào
              cũng được lưu trong dashboard của bạn.
            </p>
            {zipFile && (
              <p className="break-all text-xs text-ink-muted">
                Đã chọn: {zipFile.name}
              </p>
            )}
          </div>
        )}

        {mode === "existing" && (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-ink-muted">
              Project trong dashboard <span className="text-danger-ink">*</span>
            </span>
            <select
              required
              value={projectId}
              onChange={(event) => {
                setProjectId(event.target.value);
              }}
              disabled={submitting || !projects}
              className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-line"
            >
              <option value="">
                {projects ? "— Chọn project —" : "Đang tải…"}
              </option>
              {projects?.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                </option>
              ))}
            </select>
            {projects?.length === 0 && (
              <span className="text-xs text-ink-subtle">
                Không còn project nào để gắn.
              </span>
            )}
            <span className="text-xs text-ink-muted">
              Chọn project đang hoạt động mà bạn có quyền chỉnh sửa. Mỗi hội
              nghị dùng project riêng; hãy tạo bản sao nếu project đã dùng cho
              hội nghị khác.
            </span>
          </label>
        )}

        <Input
          label="Tên bài"
          required={mode === "template"}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          disabled={submitting}
          maxLength={200}
          placeholder={
            mode === "template"
              ? "VD: Vietnamese AI-Text Detection"
              : mode === "zip"
                ? "Mặc định lấy theo tên tệp ZIP"
                : "Mặc định lấy theo tên project"
          }
        />
        <p className="text-xs text-ink-subtle">
          Bài thuộc {group.name}, cả nhóm cùng thấy. Nhớ chia sẻ project cho các
          bạn trong nhóm để cùng chỉnh sửa.
        </p>
        {progress && (
          <p
            role="status"
            aria-live="polite"
            className="text-sm text-ink-muted"
          >
            {progress}
          </p>
        )}
        <StatusMessage
          type={error ? "error" : null}
          text={error ?? undefined}
        />
        {error &&
          prepared &&
          prepared.mode === mode &&
          (mode !== "zip" || prepared.file === zipFile) && (
            <p className="text-xs text-ink-muted">
              Project đã lưu trong dashboard. Bạn có thể thử thêm bài lại hoặc{" "}
              <Link
                href={`/editor/${prepared.id}`}
                className="font-semibold text-brand underline"
              >
                mở project
              </Link>
              .
            </p>
          )}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={submitting}
            onClick={onClose}
          >
            Huỷ
          </Button>
          <Button type="submit" loading={submitting} disabled={!canSubmit}>
            {mode === "template"
              ? "Tạo và mở editor"
              : mode === "zip"
                ? "Nhập ZIP và mở editor"
                : "Thêm bài"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
