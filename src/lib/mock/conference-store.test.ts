import { beforeEach, describe, expect, it } from "vitest";
import type { IUser } from "@/types/base.type";
import { conferenceStore } from "./conference-store";

const advisor: IUser = { id: "advisor", first_name: "Thầy", last_name: "Hướng Dẫn", email: "thay@uit.edu.vn", role: "user", academicRole: "advisor" };
const studentA: IUser = { id: "student-a", first_name: "An", last_name: "Nguyễn", email: "sv1@gm.uit.edu.vn", role: "user" };
const studentB: IUser = { id: "student-b", first_name: "Bình", last_name: "Trần", email: "sv2@gm.uit.edu.vn", role: "user" };
const stranger: IUser = { id: "stranger", first_name: "Người", last_name: "Lạ", email: "stranger@example.com", role: "user" };

const pdf = (pageCount: number | null = 4) => ({ fileName: "paper.pdf", size: 1024, pageCount });
const BEFORE_DEADLINE = new Date("2026-11-30T12:00:00").getTime();

const createRivf = (overrides: { deadline?: string | null; maxPages?: number | null; memberEmails?: string[] } = {}) =>
    conferenceStore.createConference(
        {
            name: "RIVF 2026",
            description: "IEEE, 6 trang",
            website: "",
            deadline: "2026-12-01",
            maxPages: 6,
            templateId: "ieee-conference",
            templateName: "IEEE Conference",
            templateContent: "\\documentclass[conference]{IEEEtran}",
            memberEmails: [" SV1@gm.uit.edu.vn ", "sv2@gm.uit.edu.vn", "thay@uit.edu.vn"],
            ...overrides,
        },
        advisor
    );

const createPaperA = (conferenceId: string) =>
    conferenceStore.createPaper(
        conferenceId,
        { projectId: "project-a", title: "Paper A", groupName: "Nhóm A", memberEmails: [] },
        studentA
    );

describe("mock conference review workflow", () => {
    beforeEach(() => {
        localStorage.clear();
        conferenceStore.reset();
    });

    it.each([studentA, { ...studentA, academicRole: "student" as const }, stranger])(
        "rejects conference creation by $email before saving data or notifying members",
        (user) => {
            const input = { ...createRivf(), memberEmails: [studentB.email] };
            conferenceStore.reset();

            expect(() => conferenceStore.createConference(input, user)).toThrow(
                expect.objectContaining({ status: 403 })
            );
            expect(conferenceStore.listConferences(user)).toEqual([]);
            expect(conferenceStore.listNotifications(studentB)).toEqual([]);
            expect(JSON.parse(localStorage.getItem("kltn-mock-conferences-v1")!).conferences).toEqual([]);
        }
    );

    it("allows administrators to create conferences", () => {
        const input = { ...createRivf(), memberEmails: [] };
        const admin: IUser = { ...stranger, role: "admin" };
        const created = conferenceStore.createConference(input, admin);
        expect(conferenceStore.getConference(created.id, admin).currentUserRole).toBe("advisor");
    });

    it("does not retain advisor powers after the account loses its academic role", () => {
        const conference = createRivf();
        const formerAdvisor: IUser = { ...advisor, academicRole: "student" };
        expect(conferenceStore.listConferences(formerAdvisor)).toEqual([]);
        expect(() => conferenceStore.updateConference(conference.id, conference, formerAdvisor)).toThrow(
            expect.objectContaining({ status: 403 })
        );
    });

    it("runs submit → comment → changes requested → resubmit → approve → complete", () => {
        const conference = createRivf();
        expect(conference.memberEmails).toEqual(["sv1@gm.uit.edu.vn", "sv2@gm.uit.edu.vn"]);
        expect(conferenceStore.listConferences(studentA)).toEqual([
            expect.objectContaining({ id: conference.id, currentUserRole: "student", inviteCode: null }),
        ]);

        const paper = createPaperA(conference.id);
        expect(paper.status).toBe("draft");

        const { version: v1 } = conferenceStore.submitVersion(paper.id, pdf(), "Bản đầu", studentA, BEFORE_DEADLINE);
        expect(conferenceStore.listConferences(advisor)[0]).toMatchObject({ pendingCount: 1 });

        const comment = conferenceStore.addComment(
            paper.id,
            { versionId: v1.id, page: 2, x: 1.4, y: 0.3, text: "Thiếu trích dẫn" },
            [],
            advisor
        );
        expect(comment).toMatchObject({ page: 2, x: 1, authorRole: "advisor", resolved: false });

        conferenceStore.review(paper.id, "changes_requested", "Sửa phần related work", advisor);
        expect(conferenceStore.getPaperByProject("project-a", studentA).paper).toMatchObject({
            status: "changes_requested",
        });

        conferenceStore.setCommentResolved(paper.id, comment.id, true, studentA);
        const { version: v2 } = conferenceStore.submitVersion(paper.id, pdf(), "Đã sửa", studentA, BEFORE_DEADLINE);
        expect(v2.number).toBe(2);

        const approved = conferenceStore.review(paper.id, "approved", "", advisor);
        expect(approved).toMatchObject({ status: "approved", approvedVersionId: v2.id });

        const completed = conferenceStore.completePaper(paper.id, advisor);
        expect(completed.status).toBe("completed");
        expect(completed.history.map((event) => event.type)).toEqual([
            "created",
            "submitted",
            "changes_requested",
            "submitted",
            "approved",
            "completed",
        ]);
        expect(() => conferenceStore.submitVersion(paper.id, pdf(), "", studentA, BEFORE_DEADLINE)).toThrow(
            "hoàn tất"
        );
    });

    it("enforces the deadline and page limit before saving a version", () => {
        const conference = createRivf();
        const paper = createPaperA(conference.id);

        expect(() => conferenceStore.submitVersion(paper.id, pdf(7), "", studentA, BEFORE_DEADLINE)).toThrow(
            "vượt giới hạn 6 trang"
        );
        // The deadline day counts in full.
        const lastMinute = new Date("2026-12-01T23:59:00").getTime();
        expect(conferenceStore.submitVersion(paper.id, pdf(6), "", studentA, lastMinute).version.pageCount).toBe(6);

        const nextDay = new Date("2026-12-02T00:00:01").getTime();
        expect(() => conferenceStore.submitVersion(paper.id, pdf(6), "", studentA, nextDay)).toThrow("quá deadline");

        conferenceStore.updateConference(
            conference.id,
            { ...conference, deadline: "2026-12-10", maxPages: null },
            advisor
        );
        expect(conferenceStore.submitVersion(paper.id, pdf(9), "", studentA, nextDay).version.number).toBe(2);
    });

    it("lets students join through the invite link until it is regenerated", () => {
        const conference = createRivf({ memberEmails: [] });
        const code = conference.inviteCode!;

        expect(conferenceStore.getInvite(code, stranger)).toMatchObject({ name: "RIVF 2026", alreadyMember: false });
        conferenceStore.joinByInvite(code, stranger);
        expect(conferenceStore.getConference(conference.id, stranger).currentUserRole).toBe("student");
        expect(conferenceStore.getConference(conference.id, stranger).conference.inviteCode).toBeNull();

        const regenerated = conferenceStore.regenerateInvite(conference.id, advisor);
        expect(regenerated.inviteCode).not.toBe(code);
        expect(() => conferenceStore.joinByInvite(code, studentB)).toThrow("không hợp lệ");
        expect(() => conferenceStore.regenerateInvite(conference.id, stranger)).toThrow();
    });

    it("notifies the advisor of submissions and the group of decisions", () => {
        const conference = createRivf();
        expect(conferenceStore.listNotifications(studentA)[0].title).toContain("Bạn được mời");

        const paper = createPaperA(conference.id);
        conferenceStore.submitVersion(paper.id, pdf(), "", studentA, BEFORE_DEADLINE);
        expect(conferenceStore.listNotifications(advisor)[0]).toMatchObject({
            title: expect.stringContaining("gửi v1"),
            href: `/conferences/${conference.id}/papers/${paper.id}`,
            read: false,
        });

        conferenceStore.review(paper.id, "changes_requested", "Viết lại abstract", advisor);
        expect(conferenceStore.listNotifications(studentA)[0]).toMatchObject({ body: "Viết lại abstract" });
        expect(conferenceStore.listNotifications(studentB)).toHaveLength(1);

        conferenceStore.markNotificationsRead(null, studentA);
        expect(conferenceStore.listNotifications(studentA).every((item) => item.read)).toBe(true);
    });

    it("keeps groups apart and reserves decisions for the advisor", () => {
        const conference = createRivf();
        const paper = conferenceStore.createPaper(
            conference.id,
            { projectId: "project-a", title: "Paper A", groupName: "Nhóm A", memberEmails: ["outsider@x.com"] },
            studentA
        );
        expect(paper.memberEmails).toEqual(["sv1@gm.uit.edu.vn"]);

        expect(conferenceStore.getConference(conference.id, studentB).papers).toHaveLength(0);
        expect(conferenceStore.getConference(conference.id, advisor).papers).toHaveLength(1);
        expect(() => conferenceStore.getPaper(paper.id, studentB)).toThrow();
        expect(() => conferenceStore.getConference(conference.id, stranger)).toThrow();

        expect(() => conferenceStore.review(paper.id, "approved", "", advisor)).toThrow("chưa được gửi");
        expect(() => conferenceStore.completePaper(paper.id, advisor)).toThrow("chưa được duyệt");
        conferenceStore.submitVersion(paper.id, pdf(), "", studentA, BEFORE_DEADLINE);
        expect(() => conferenceStore.review(paper.id, "approved", "", studentA)).toThrow();
        expect(() => conferenceStore.submitVersion(paper.id, pdf(), "", advisor, BEFORE_DEADLINE)).toThrow();
        expect(() => conferenceStore.updateConference(conference.id, conference, studentA)).toThrow();
    });

    it("stores image attachments on comments and validates them", () => {
        const conference = createRivf();
        const paper = createPaperA(conference.id);
        const { version } = conferenceStore.submitVersion(paper.id, pdf(), "", studentA, BEFORE_DEADLINE);
        const at = { versionId: version.id, page: 1, x: 0.5, y: 0.5 };
        const screenshot = { name: "anh-1.png", mimeType: "image/png", size: 2048 };

        const imageOnly = conferenceStore.addComment(paper.id, { ...at, text: "" }, [screenshot, screenshot], advisor);
        expect(imageOnly.attachments).toHaveLength(2);
        expect(imageOnly.attachments[0].id).not.toBe(imageOnly.attachments[1].id);
        expect(conferenceStore.getAttachment(paper.id, imageOnly.attachments[0].id, studentA)).toMatchObject(screenshot);
        expect(() => conferenceStore.getAttachment(paper.id, imageOnly.attachments[0].id, studentB)).toThrow();

        expect(() => conferenceStore.addComment(paper.id, { ...at, text: " " }, [], advisor)).toThrow("đính kèm ảnh");
        expect(() =>
            conferenceStore.addComment(paper.id, { ...at, text: "x" }, Array(5).fill(screenshot), advisor)
        ).toThrow("tối đa 4 ảnh");
        expect(() =>
            conferenceStore.addComment(paper.id, { ...at, text: "x" }, [{ ...screenshot, mimeType: "application/pdf" }], advisor)
        ).toThrow("file ảnh");
        expect(() =>
            conferenceStore.addComment(paper.id, { ...at, text: "x" }, [{ ...screenshot, size: 6 * 1024 * 1024 }], advisor)
        ).toThrow("5MB");

        expect(conferenceStore.deleteComment(paper.id, imageOnly.id, advisor).removedFileIds).toEqual(
            imageOnly.attachments.map((attachment) => attachment.id)
        );
    });

    it("refuses to attach one project to two papers", () => {
        const conference = createRivf();
        const input = { projectId: "project-a", title: "", groupName: "", memberEmails: [] };
        conferenceStore.createPaper(conference.id, input, studentA);
        expect(() => conferenceStore.createPaper(conference.id, input, studentB)).toThrow("đã được gắn");
    });
});
