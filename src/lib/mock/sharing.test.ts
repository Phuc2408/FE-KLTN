import { beforeEach, describe, expect, it } from "vitest";
import type { IUser } from "@/types/base.type";
import { mockStore } from "./store";

const owner: IUser = { id: "owner", first_name: "Project", last_name: "Owner", email: "owner@example.com", role: "user" };
const guest: IUser = { id: "guest", first_name: "Shared", last_name: "Editor", email: "editor@example.com", role: "user" };

describe("project sharing", () => {
    beforeEach(() => {
        localStorage.clear();
        mockStore.reset();
    });

    it("grants the invited role only after the matching account accepts", () => {
        const { projectId } = mockStore.createProject("Shared paper", owner);
        const invitation = mockStore.createInvitation(projectId, guest.email, "editor", owner);
        const token = invitation.inviteUrl.split("/").pop() as string;

        expect(() => mockStore.respondToInvitation(token, "accepted", { ...guest, email: "wrong@example.com" })).toThrow();
        expect(mockStore.respondToInvitation(token, "accepted", guest)).toEqual({ projectId, status: "accepted" });
        expect(mockStore.getProject(projectId, guest)?.currentUserRole).toBe("editor");
        expect(mockStore.listProjects(guest)[0]).toMatchObject({ id: projectId, access: "shared", role: "editor" });
    });

    it("prevents non-owners from inviting collaborators", () => {
        const { projectId } = mockStore.createProject("Owned paper", owner);
        expect(() => mockStore.createInvitation(projectId, "new@example.com", "viewer", guest)).toThrow();
    });
});
