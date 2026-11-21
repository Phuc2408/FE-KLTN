import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { projectService } from "@/features/projects/services/project.service";
import { importProjectZip } from "@/features/projects/services/project-import.service";
import { conferenceService } from "../services/conference.service";
import type {
  Conference,
  ConferenceGroup,
  Paper,
} from "../types/conference.type";
import { createProjectFromTemplate } from "../utils/project";
import { AddPaperDialog } from "./AddPaperDialog";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next/link", async () => {
  const { createElement: h } = await import("react");
  return { default: (props: Record<string, unknown>) => h("a", props) };
});
vi.mock("@/features/projects/services/project.service", () => ({
  projectService: { getAll: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/features/projects/services/project-import.service", () => ({
  importProjectZip: vi.fn(),
}));
vi.mock("../services/conference.service", () => ({
  conferenceService: { createPaper: vi.fn() },
}));
vi.mock("../utils/project", () => ({ createProjectFromTemplate: vi.fn() }));

describe("AddPaperDialog", () => {
  let container: HTMLDivElement;
  let root: Root;
  const onCreated = vi.fn(),
    onClose = vi.fn();
  const conference = {
    id: "conference",
    name: "Conference",
    templateName: "Article",
    templateContent: "\\documentclass{article}",
  } as Conference;
  const group = { id: "group", name: "Group" } as ConferenceGroup;
  const file = new File(["zip fixture"], "My thesis.zip", {
    type: "application/zip",
  });
  const render = async (hasTemplate = true) => {
    await act(async () =>
      root.render(
        createElement(AddPaperDialog, {
          conference: {
            ...conference,
            templateContent: hasTemplate ? conference.templateContent : "",
          },
          group,
          attachedProjectIds: ["attached"],
          onCreated,
          onClose,
        }),
      ),
    );
  };
  const chooseZip = async () => {
    const radio = [
      ...container.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
    ].find((element) =>
      element.closest("label")?.textContent?.includes("Import a ZIP"),
    )!;
    await act(async () => radio.click());
    const input =
      container.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [file],
    });
    await act(async () =>
      input.dispatchEvent(new Event("change", { bubbles: true })),
    );
  };
  const submit = () =>
    act(async () => {
      container
        .querySelector("form")!
        .dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
    });
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    vi.mocked(projectService.getAll).mockResolvedValue({ projects: [] });
    vi.mocked(importProjectZip).mockResolvedValue({ projectId: "imported" });
    vi.mocked(createProjectFromTemplate).mockResolvedValue("template-project");
    vi.mocked(conferenceService.createPaper).mockResolvedValue({
      id: "paper",
    } as Paper);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("offers template, ZIP and dashboard sources, then imports and attaches the ZIP before opening the editor", async () => {
    await render();
    expect(container.querySelectorAll('input[type="radio"]')).toHaveLength(3);
    await chooseZip();
    await submit();
    await vi.waitFor(() =>
      expect(push).toHaveBeenCalledWith("/editor/imported"),
    );
    expect(importProjectZip).toHaveBeenCalledWith(file, expect.any(Function));
    expect(conferenceService.createPaper).toHaveBeenCalledWith("conference", {
      projectId: "imported",
      title: "My thesis",
    });
    expect(onCreated).not.toHaveBeenCalled();
  });

  it("offers ZIP even if the conference has no template", async () => {
    await render(false);
    expect(container.querySelectorAll('input[type="radio"]')).toHaveLength(2);
    await chooseZip();
    await submit();
    await vi.waitFor(() =>
      expect(push).toHaveBeenCalledWith("/editor/imported"),
    );
  });

  it("retains the imported project if attaching fails and reuses it on retry", async () => {
    vi.mocked(conferenceService.createPaper).mockRejectedValueOnce(
      new Error("Network error"),
    );
    await render();
    await chooseZip();
    await submit();
    await vi.waitFor(() =>
      expect(container.textContent).toContain("The project is saved in your dashboard"),
    );
    expect(container.querySelector("a")?.getAttribute("href")).toBe(
      "/editor/imported",
    );
    expect(projectService.delete).not.toHaveBeenCalled();
    await submit();
    await vi.waitFor(() =>
      expect(push).toHaveBeenCalledWith("/editor/imported"),
    );
    expect(importProjectZip).toHaveBeenCalledTimes(1);
    expect(conferenceService.createPaper).toHaveBeenCalledTimes(2);
  });

  it("shows archive-validation errors without attaching or opening a project", async () => {
    vi.mocked(importProjectZip).mockRejectedValueOnce(
      new Error("The ZIP file must contain at least one LaTeX (.tex) file."),
    );
    await render();
    await chooseZip();
    await submit();
    await vi.waitFor(() =>
      expect(container.textContent).toContain("at least one LaTeX"),
    );
    expect(conferenceService.createPaper).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(
      container.querySelector<HTMLButtonElement>('button[type="submit"]')
        ?.disabled,
    ).toBe(false);
  });

  it("shows import progress, prevents duplicate imports and blocks closing during the upload", async () => {
    let finish!: (result: { projectId: string }) => void;
    vi.mocked(importProjectZip).mockImplementationOnce((_file, progress) => {
      progress?.("Importing file 1/3…");
      return new Promise((resolve) => {
        finish = resolve;
      });
    });
    await render();
    await chooseZip();
    await submit();
    await vi.waitFor(() =>
      expect(container.textContent).toContain("Importing file 1/3"),
    );
    expect(
      container.querySelector<HTMLButtonElement>('button[aria-label="Close"]')
        ?.disabled,
    ).toBe(true);
    await act(async () =>
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })),
    );
    expect(onClose).not.toHaveBeenCalled();
    await submit();
    expect(importProjectZip).toHaveBeenCalledTimes(1);
    await act(async () => finish({ projectId: "imported" }));
    expect(push).toHaveBeenCalledWith("/editor/imported");
  });

  it("selects an editable active project from the dashboard without importing or cloning it", async () => {
    vi.mocked(projectService.getAll).mockResolvedValue({
      projects: [
        { id: "owner", title: "My project", role: "owner" },
        { id: "editor", title: "Shared editable", role: "editor" },
        { id: "viewer", title: "Read only", role: "viewer" },
        {
          id: "archived",
          title: "Archived",
          role: "owner",
          status: "archived",
        },
        { id: "attached", title: "Already attached", role: "owner" },
      ],
    } as Awaited<ReturnType<typeof projectService.getAll>>);
    await render(false);
    const trigger = container.querySelector<HTMLButtonElement>(
      "button[aria-haspopup=listbox]",
    )!;
    expect(trigger.textContent).toBe("Choose a project");
    await act(async () => trigger.click());
    const options = [
      ...document.querySelectorAll<HTMLElement>("[role=option]"),
    ];
    expect(options.map((option) => option.textContent)).toEqual([
      "My project",
      "Shared editable",
    ]);
    await act(async () => options[0].click());
    await submit();
    expect(conferenceService.createPaper).toHaveBeenCalledWith("conference", {
      projectId: "owner",
      title: "My project",
    });
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(importProjectZip).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });
});
