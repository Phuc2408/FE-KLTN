import { beforeEach, describe, expect, it } from "vitest";
import type { IUser } from "@/types/base.type";
import { mockStore } from "./store";

const owner: IUser = { id: "owner-user", first_name: "Project", last_name: "Owner", email: "owner@example.com", role: "user" };

describe("mock project lifecycle", () => {
    beforeEach(() => {
        localStorage.clear();
        mockStore.reset();
    });

    it("creates, renames, archives, restores and clones an owned project", () => {
        const { projectId } = mockStore.createProject("Research draft", owner);
        expect(mockStore.listProjects(owner)).toEqual(expect.arrayContaining([expect.objectContaining({ id: projectId, title: "Research draft", access: "owner" })]));

        mockStore.renameProject(projectId, "Final thesis");
        mockStore.setProjectStatus(projectId, "archived");
        expect(mockStore.listProjects(owner).find((project) => project.id === projectId)).toMatchObject({ title: "Final thesis", status: "archived" });

        mockStore.setProjectStatus(projectId, "active");
        const clone = mockStore.cloneProject(projectId, owner);
        expect(mockStore.getProject(clone.projectId, owner)).toMatchObject({ title: "Final thesis (copy)", currentUserRole: "owner" });
    });

    it("does not expose an owner's private project to another user", () => {
        mockStore.createProject("Private", owner);
        const stranger: IUser = { ...owner, id: "stranger", email: "stranger@example.com" };
        expect(mockStore.listProjects(stranger)).toHaveLength(0);
    });
});
