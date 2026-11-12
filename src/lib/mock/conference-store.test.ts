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

/** The advisor creates a group and puts the students in it. */
const createGroup = (conferenceId: string, name: string, members: IUser[]) => {
    const group = conferenceStore.createGroup(conferenceId, name, advisor);
    return members.length > 0
        ? conferenceStore.addGroupMembers(group.id, members.map((member) => member.email), advisor)
        : group;
};

const createPaperA = (conferenceId: string) => {
    createGroup(conferenceId, "Nhóm A", [studentA]);
    return conferenceStore.createPaper(conferenceId, { projectId: "project-a", title: "Paper A" }, studentA);
};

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
        const paper = createPaperA(conference.id);
        expect(paper).toMatchObject({ groupName: "Nhóm A", memberEmails: ["sv1@gm.uit.edu.vn"] });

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
        ).toThrow("PNG, JPEG, GIF hoặc WebP");
        // An SVG is an image, but one that can carry script.
        expect(() =>
            conferenceStore.addComment(paper.id, { ...at, text: "x" }, [{ ...screenshot, mimeType: "image/svg+xml" }], advisor)
        ).toThrow("PNG, JPEG, GIF hoặc WebP");
        expect(() =>
            conferenceStore.addComment(paper.id, { ...at, text: "x" }, [{ ...screenshot, size: 6 * 1024 * 1024 }], advisor)
        ).toThrow("5MB");

        expect(conferenceStore.deleteComment(paper.id, imageOnly.id, advisor).removedFileIds).toEqual(
            imageOnly.attachments.map((attachment) => attachment.id)
        );
    });

    it("refuses to attach one project to two papers", () => {
        const conference = createRivf();
        createGroup(conference.id, "Nhóm A", [studentA]);
        createGroup(conference.id, "Nhóm B", [studentB]);
        const input = { projectId: "project-a", title: "" };
        conferenceStore.createPaper(conference.id, input, studentA);
        expect(() => conferenceStore.createPaper(conference.id, input, studentB)).toThrow("đã được gắn");
    });

    it("lets the group rename its paper", () => {
        const conference = createRivf();
        const paper = createPaperA(conference.id);

        expect(conferenceStore.updatePaper(paper.id, { title: "  Paper A v2 " }, studentA).title).toBe("Paper A v2");
        expect(() => conferenceStore.updatePaper(paper.id, { title: " " }, studentA)).toThrow("không được để trống");
        expect(() => conferenceStore.updatePaper(paper.id, { title: "X" }, advisor)).toThrow(expect.objectContaining({ status: 403 }));
    });

    it("lets the group withdraw a paper until it is approved, and the advisor at any time", () => {
        const conference = createRivf();
        const draft = createPaperA(conference.id);
        const { version } = conferenceStore.submitVersion(draft.id, pdf(), "", studentA, BEFORE_DEADLINE);

        expect(conferenceStore.removePaper(draft.id, studentA)).toEqual({ removedFileIds: [version.id] });
        expect(conferenceStore.getConference(conference.id, advisor).papers).toEqual([]);
        expect(conferenceStore.listNotifications(advisor)[0]).toMatchObject({ title: "Bài “Paper A” đã bị gỡ" });

        const approved = conferenceStore.createPaper(conference.id, { projectId: "project-b", title: "Paper B" }, studentA);
        conferenceStore.submitVersion(approved.id, pdf(), "", studentA, BEFORE_DEADLINE);
        conferenceStore.review(approved.id, "approved", "", advisor);
        expect(() => conferenceStore.removePaper(approved.id, studentA)).toThrow(expect.objectContaining({ status: 403 }));

        conferenceStore.removePaper(approved.id, advisor);
        expect(conferenceStore.listNotifications(studentA)[0]).toMatchObject({ title: "Bài “Paper B” đã bị gỡ" });
    });

    describe("groups", () => {
        it("are created by the advisor with distinct names, and only a member can add a paper", () => {
            const conference = createRivf();
            const group = conferenceStore.createGroup(conference.id, " Nhóm A ", advisor);

            expect(group).toMatchObject({ name: "Nhóm A", memberEmails: [], inviteCode: expect.any(String) });
            expect(() => conferenceStore.createGroup(conference.id, "nhóm a", advisor)).toThrow("Đã có nhóm");
            expect(() => conferenceStore.createGroup(conference.id, "Nhóm B", stranger)).toThrow(expect.objectContaining({ status: 403 }));
            expect(() => conferenceStore.createPaper(conference.id, { projectId: "p", title: "" }, studentA)).toThrow("chưa thuộc nhóm nào");
        });

        it("lets an invited student create one group, invite members, and appear in the advisor view", () => {
            const conference = createRivf({ memberEmails: [] });
            expect(() => conferenceStore.createGroup(conference.id, "Nhóm mới", studentA)).toThrow(
                expect.objectContaining({ status: 403 })
            );
            conferenceStore.joinByInvite(conference.inviteCode!, studentA);
            const group = conferenceStore.createGroup(conference.id, "Nhóm mới", studentA);
            expect(group.memberEmails).toEqual([studentA.email]);
            expect(() => conferenceStore.createGroup(conference.id, "Nhóm khác", studentA)).toThrow("đã thuộc một nhóm");
            conferenceStore.addGroupMembers(group.id, [studentB.email], studentA);
            conferenceStore.reload();
            expect(conferenceStore.getConference(conference.id, advisor).groups).toEqual([
                expect.objectContaining({ id: group.id, memberEmails: [studentA.email, studentB.email] }),
            ]);
            expect(conferenceStore.getConference(conference.id, studentB).groups[0].id).toBe(group.id);
            expect(conferenceStore.listNotifications(advisor)).toEqual(expect.arrayContaining([
                expect.objectContaining({ title: expect.stringContaining("đã tạo Nhóm mới") }),
            ]));
        });

        it("hand out join links that put a student in the conference and the group", () => {
            const conference = createRivf({ memberEmails: [] });
            const groupA = conferenceStore.createGroup(conference.id, "Nhóm A", advisor);
            const groupB = conferenceStore.createGroup(conference.id, "Nhóm B", advisor);

            expect(conferenceStore.getInvite(groupA.inviteCode!, stranger)).toMatchObject({ groupName: "Nhóm A", alreadyMember: false });
            conferenceStore.joinByInvite(groupA.inviteCode!, stranger);

            const detail = conferenceStore.getConference(conference.id, stranger);
            expect(detail.currentUserRole).toBe("student");
            // A student sees only their own group, without its join code.
            expect(detail.groups).toEqual([expect.objectContaining({ name: "Nhóm A", memberEmails: [stranger.email], inviteCode: null })]);
            expect(conferenceStore.getInvite(groupA.inviteCode!, stranger).alreadyMember).toBe(true);
            expect(() => conferenceStore.joinByInvite(groupB.inviteCode!, stranger)).toThrow("Bạn đã thuộc Nhóm A");

            conferenceStore.regenerateGroupInvite(groupA.id, advisor);
            expect(() => conferenceStore.joinByInvite(groupA.inviteCode!, studentA)).toThrow("không hợp lệ");
        });

        it("let members add people by e-mail, bringing newcomers into the conference, and only leave themselves", () => {
            const conference = createRivf();
            const group = createGroup(conference.id, "Nhóm A", [studentA]);
            const paper = conferenceStore.createPaper(conference.id, { projectId: "project-a", title: "Paper A" }, studentA);
            expect(conferenceStore.getConference(conference.id, studentA).ungroupedEmails).toEqual([studentB.email]);

            // Someone outside the conference joins it on the way, without the advisor.
            conferenceStore.addGroupMembers(group.id, [stranger.email], studentA);
            expect(conferenceStore.getConference(conference.id, stranger).currentUserRole).toBe("student");
            expect(conferenceStore.getPaper(paper.id, stranger).paper.title).toBe("Paper A");
            expect(conferenceStore.listNotifications(advisor)[0]).toMatchObject({ title: "Nhóm A thêm 1 người vào RIVF 2026" });
            expect(() => conferenceStore.addGroupMembers(group.id, [advisor.email], studentA)).toThrow("Người hướng dẫn");

            createGroup(conference.id, "Nhóm B", [studentB]);
            expect(() => conferenceStore.addGroupMembers(group.id, [studentB.email], studentA)).toThrow("đã thuộc Nhóm B");
            conferenceStore.removeGroupMember(conferenceStore.getConference(conference.id, studentB).groups[0].id, studentB.email, studentB);

            conferenceStore.addGroupMembers(group.id, [studentB.email], studentA);
            // The group's papers follow its members.
            expect(conferenceStore.getPaper(paper.id, studentB).paper.memberEmails).toEqual([studentA.email, stranger.email, studentB.email]);
            expect(conferenceStore.listNotifications(studentB)[0]).toMatchObject({ title: "Bạn được thêm vào Nhóm A" });

            expect(() => conferenceStore.removeGroupMember(group.id, studentA.email, studentB)).toThrow(expect.objectContaining({ status: 403 }));
            conferenceStore.removeGroupMember(group.id, studentB.email, studentB);
            expect(() => conferenceStore.getPaper(paper.id, studentB)).toThrow();

            conferenceStore.addGroupMembers(group.id, [studentB.email], advisor);
            conferenceStore.removeGroupMember(group.id, studentB.email, advisor);
            expect(conferenceStore.getConference(conference.id, advisor).ungroupedEmails).toEqual([studentB.email]);
        });

        it("are renamed by the advisor or a member into their papers, and kept while they have papers", () => {
            const conference = createRivf();
            const paper = createPaperA(conference.id);
            const group = conferenceStore.getConference(conference.id, advisor).groups[0];

            conferenceStore.renameGroup(group.id, "Nhóm Alpha", advisor);
            expect(conferenceStore.getPaper(paper.id, studentA).paper.groupName).toBe("Nhóm Alpha");
            expect(conferenceStore.renameGroup(group.id, "Nhóm Beta", studentA).name).toBe("Nhóm Beta");
            expect(() => conferenceStore.renameGroup(group.id, "X", studentB)).toThrow(expect.objectContaining({ status: 403 }));

            expect(() => conferenceStore.deleteGroup(group.id, advisor)).toThrow("còn 1 bài");
            conferenceStore.removePaper(paper.id, advisor);
            conferenceStore.deleteGroup(group.id, advisor);
            expect(conferenceStore.getConference(conference.id, advisor).groups).toEqual([]);
        });

        it("leave with a student taken out of the conference", () => {
            const conference = createRivf();
            const group = createGroup(conference.id, "Nhóm A", [studentA, studentB]);

            conferenceStore.setMembers(conference.id, [studentB.email], advisor);
            expect(conferenceStore.getConference(conference.id, advisor).groups[0].memberEmails).toEqual([studentB.email]);
            expect(group.id).toBe(conferenceStore.getConference(conference.id, studentB).groups[0].id);
        });

        it("tell each member which of their projects are papers, and where", () => {
            const conference = createRivf();
            const paper = createPaperA(conference.id);

            expect(conferenceStore.listPaperLinks(studentA)).toEqual([{
                projectId: "project-a",
                paperId: paper.id,
                paperTitle: "Paper A",
                status: "draft",
                conferenceId: conference.id,
                conferenceName: "RIVF 2026",
                groupName: "Nhóm A",
            }]);
            // Outside the group, the paper stays hidden.
            expect(conferenceStore.listPaperLinks(studentB)).toEqual([]);
        });

        it("can be reminded by the advisor only, quoting the deadline", () => {
            const conference = createRivf();
            const group = createGroup(conference.id, "Nhóm A", [studentA]);

            expect(conferenceStore.remindGroup(group.id, "", advisor)).toEqual({ notified: 1 });
            expect(conferenceStore.listNotifications(studentA)[0]).toMatchObject({
                title: "Nhắc nhở: Nhóm A",
                body: expect.stringContaining("Hạn nộp: 2026-12-01"),
            });
            expect(() => conferenceStore.remindGroup(group.id, "", studentA)).toThrow(expect.objectContaining({ status: 403 }));
        });

        it("are built from the group names of papers saved before groups existed", () => {
            const now = "2026-11-01T00:00:00.000Z";
            const legacyPaper = (id: string, groupName: string, memberEmails: string[]) => ({
                id, conferenceId: "c1", projectId: `project-${id}`, title: id, groupName, memberEmails,
                status: "draft", versions: [], comments: [], history: [], approvedVersionId: null, createdAt: now, updatedAt: now,
            });
            const conference = { ...createRivf(), id: "c1" };
            localStorage.setItem("kltn-mock-conferences-v1", JSON.stringify({
                conferences: [conference],
                papers: [legacyPaper("p1", "Nhóm A", [studentA.email]), legacyPaper("p2", "Nhóm A", [studentB.email])],
                notifications: [],
            }));
            conferenceStore.reload();

            const { groups, papers } = conferenceStore.getConference("c1", advisor);
            expect(groups).toEqual([expect.objectContaining({ name: "Nhóm A", memberEmails: [studentA.email, studentB.email] })]);
            expect(papers.map((paper) => paper.groupId)).toEqual([groups[0].id, groups[0].id]);
            expect(papers.every((paper) => paper.memberEmails.length === 2)).toBe(true);
        });
    });
});
