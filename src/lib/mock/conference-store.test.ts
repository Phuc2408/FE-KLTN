import { beforeEach, describe, expect, it } from "vitest";
import type { IUser } from "@/types/base.type";
import { conferenceStore } from "./conference-store";

const advisor: IUser = { id: "advisor", first_name: "Thầy", last_name: "Hướng Dẫn", email: "thay@uit.edu.vn", role: "user", academicRole: "advisor" };
const admin: IUser = { ...advisor, id: "admin", email: "admin@example.com", role: "admin", academicRole: undefined };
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
            memberEmails: [" SV1@gm.uit.edu.vn ", "sv2@gm.uit.edu.vn"],
            reviewerEmails: [advisor.email],
            ...overrides,
        },
        admin
    );

/** The advisor creates a group and puts the students in it. */
const createGroup = (conferenceId: string, name: string, members: IUser[]) => {
    const group = conferenceStore.createGroup(conferenceId, name, admin);
    return members.length > 0
        ? conferenceStore.addGroupMembers(group.id, members.map((member) => member.email), admin)
        : group;
};

const currentVersion = (paperId: string) => conferenceStore.getPaper(paperId, admin).paper.versions.at(-1)?.id ?? "no-version";

const createPaperA = (conferenceId: string) => {
    createGroup(conferenceId, "Nhóm A", [studentA]);
    return conferenceStore.createPaper(conferenceId, { projectId: "project-a", title: "Paper A" }, studentA);
};

describe("mock conference review workflow", () => {
    it("keeps whole-paper feedback and student replies independent from review decisions", () => {
        const conference = createRivf(), paper = createPaperA(conference.id);
        const { version } = conferenceStore.submitVersion(paper.id, pdf(), "", studentA, BEFORE_DEADLINE);
        const general = conferenceStore.addComment(paper.id, { scope: 'paper', versionId: version.id, text: 'Fix layout' }, [], advisor);
        expect(general).toMatchObject({ page: null, x: null, y: null, selection: null });
        const reply = conferenceStore.addComment(paper.id, { parentId: general.id, versionId: version.id, text: 'Updated', page: 1, x: 0.5, y: 0.5 }, [], studentA);
        expect(reply).toMatchObject({ parentId: general.id, page: null, x: null, y: null });
        expect(conferenceStore.getPaper(paper.id, advisor).paper.status).toBe('submitted');
        expect(() => conferenceStore.addComment(paper.id, { scope: 'paper', versionId: version.id, text: 'Student root' }, [], studentA)).toThrow(expect.objectContaining({ status: 403 }));
    });
    it("limits the whole group to one paper and preserves the existing paper", () => {
        const conference = createRivf();
        const firstGroup = createGroup(conference.id, "Same group", [studentA, studentB]);
        const first = conferenceStore.createPaper(conference.id, { projectId: "first", title: "First" }, studentA);
        expect(() => conferenceStore.createPaper(conference.id, { projectId: "second", title: "Second" }, studentB))
            .toThrow("Each group can have only one paper");
        expect(conferenceStore.getConference(conference.id, studentA).papers.map(p => p.id)).toEqual([first.id]);
        expect(first.groupId).toBe(firstGroup.id);
    });

    it("rejects student annotations but accepts replies to the assigned lecturer", () => {
        const conference = createRivf();
        const paper = createPaperA(conference.id);
        const { version } = conferenceStore.submitVersion(paper.id, pdf(), "", studentA, BEFORE_DEADLINE);
        const at = { versionId: version.id, page: 1, x: 0.2, y: 0.3, text: "Feedback" };
        expect(() => conferenceStore.addComment(paper.id, at, [], studentA)).toThrow(expect.objectContaining({ status: 403 }));
        const comment = conferenceStore.addComment(paper.id, at, [], advisor);
        const reply = conferenceStore.addComment(paper.id, { ...at, parentId: comment.id, x: 0.9, y: 0.9, text: "Reply" }, [], studentA);
        expect(reply).toMatchObject({ parentId: comment.id, x: 0.2, y: 0.3, authorRole: "student" });
    });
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
        expect(conferenceStore.getConference(created.id, admin).currentUserRole).toBe("admin");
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

        conferenceStore.review(paper.id, "changes_requested", "Sửa phần related work", advisor, currentVersion(paper.id));
        expect(conferenceStore.getPaperByProject("project-a", studentA).paper).toMatchObject({
            status: "changes_requested",
        });

        conferenceStore.setCommentResolved(paper.id, comment.id, true, studentA);
        const { version: v2 } = conferenceStore.submitVersion(paper.id, pdf(), "Đã sửa", studentA, BEFORE_DEADLINE);
        expect(v2.number).toBe(2);

        const approved = conferenceStore.review(paper.id, "approved", "", advisor, currentVersion(paper.id));
        expect(approved).toMatchObject({ status: "approved", approvedVersionId: v2.id });

        const completed = conferenceStore.completePaper(paper.id, advisor, currentVersion(paper.id));
        expect(completed.status).toBe("completed");
        expect(completed.history.map((event) => event.type)).toEqual([
            "created",
            "submitted",
            "changes_requested",
            "submitted",
            "approved",
            "completed",
        ]);
        expect(conferenceStore.submitVersion(paper.id, pdf(), "", studentA, BEFORE_DEADLINE).paper.status).toBe("submitted");
        expect(conferenceStore.getPaper(paper.id, studentA).paper.externalSubmissions[0].versionId).toBe(v2.id);
    });

    it("enforces the deadline and page limit before saving a version", () => {
        const conference = createRivf();
        const paper = createPaperA(conference.id);

        expect(() => conferenceStore.submitVersion(paper.id, pdf(7), "", studentA, BEFORE_DEADLINE)).toThrow(
            "over the 6-page limit"
        );
        // The deadline day counts in full.
        const lastMinute = new Date("2026-12-01T23:59:00").getTime();
        expect(conferenceStore.submitVersion(paper.id, pdf(6), "", studentA, lastMinute).version.pageCount).toBe(6);

        const nextDay = new Date("2026-12-02T00:00:01").getTime();
        expect(() => conferenceStore.submitVersion(paper.id, pdf(6), "", studentA, nextDay)).toThrow("has passed");

        conferenceStore.updateConference(
            conference.id,
            { ...conference, deadline: "2026-12-10", maxPages: null },
            admin
        );
        expect(conferenceStore.submitVersion(paper.id, pdf(9), "", studentA, nextDay).version.number).toBe(2);
    });

    it('requires all current lecturers on the same PDF and preserves votes on assignment changes',()=>{
        const second:IUser={...advisor,id:'lecturer-2',email:'second@example.com'};
        const conference=createRivf(), paper=createPaperA(conference.id);
        conferenceStore.setReviewers(conference.id,[advisor.email,second.email],admin);
        const {version:v1}=conferenceStore.submitVersion(paper.id,pdf(),'',studentA,BEFORE_DEADLINE);
        expect(conferenceStore.review(paper.id,'approved','',advisor,v1.id).status).toBe('submitted');
        expect(conferenceStore.review(paper.id,'approved','',second,v1.id).status).toBe('approved');
        conferenceStore.setReviewers(conference.id,[advisor.email],admin);
        conferenceStore.setReviewers(conference.id,[advisor.email,second.email],admin);
        expect(conferenceStore.getPaper(paper.id,studentA).paper.status).toBe('approved');
        const root=conferenceStore.addComment(paper.id,{versionId:v1.id,page:1,x:0.2,y:0.3,text:'Question'},[],advisor);
        const reply=conferenceStore.addComment(paper.id,{versionId:v1.id,parentId:root.id,page:2,x:0.8,y:0.8,text:'Reply'},[],studentA);
        expect(reply).toMatchObject({parentId:root.id,page:1,x:0.2,y:0.3});
        const {version:v2}=conferenceStore.submitVersion(paper.id,pdf(),'',studentA,BEFORE_DEADLINE);
        expect(conferenceStore.getPaper(paper.id,studentA).paper.status).toBe('submitted');
        expect(()=>conferenceStore.review(paper.id,'approved','',advisor,v1.id)).toThrow(expect.objectContaining({code:'PAPER_VERSION_STALE'}));
        expect(conferenceStore.review(paper.id,'approved','',advisor,v2.id).status).toBe('submitted');
        expect(conferenceStore.getPaper(paper.id,studentA).paper.comments).toHaveLength(2);
    });

    it("lets students join through the invite link until it is regenerated", () => {
        const conference = createRivf({ memberEmails: [] });
        const code = conference.inviteCode!;

        expect(conferenceStore.getInvite(code, stranger)).toMatchObject({ name: "RIVF 2026", alreadyMember: false });
        conferenceStore.joinByInvite(code, stranger);
        expect(conferenceStore.getConference(conference.id, stranger).currentUserRole).toBe("student");
        expect(conferenceStore.getConference(conference.id, stranger).conference.inviteCode).toBeNull();

        const regenerated = conferenceStore.regenerateInvite(conference.id, admin);
        expect(regenerated.inviteCode).not.toBe(code);
        expect(() => conferenceStore.joinByInvite(code, studentB)).toThrow("invalid or was replaced");
        expect(() => conferenceStore.regenerateInvite(conference.id, stranger)).toThrow();
    });

    it("notifies the advisor of submissions and the group of decisions", () => {
        const conference = createRivf();
        expect(conferenceStore.listNotifications(studentA)[0].title).toContain("You were invited");

        const paper = createPaperA(conference.id);
        conferenceStore.submitVersion(paper.id, pdf(), "", studentA, BEFORE_DEADLINE);
        expect(conferenceStore.listNotifications(advisor)[0]).toMatchObject({
            title: expect.stringContaining("submitted v1"),
            href: `/conferences/${conference.id}/papers/${paper.id}`,
            read: false,
        });

        conferenceStore.review(paper.id, "changes_requested", "Viết lại abstract", advisor, currentVersion(paper.id));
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

        expect(() => conferenceStore.review(paper.id, "approved", "", advisor, currentVersion(paper.id))).toThrow(expect.objectContaining({ code: "PAPER_VERSION_STALE" }));
        expect(() => conferenceStore.completePaper(paper.id, advisor, currentVersion(paper.id))).toThrow("not approved yet");
        conferenceStore.submitVersion(paper.id, pdf(), "", studentA, BEFORE_DEADLINE);
        expect(() => conferenceStore.review(paper.id, "approved", "", studentA, currentVersion(paper.id))).toThrow();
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

        expect(() => conferenceStore.addComment(paper.id, { ...at, text: " " }, [], advisor)).toThrow("attach an image");
        expect(() =>
            conferenceStore.addComment(paper.id, { ...at, text: "x" }, Array(5).fill(screenshot), advisor)
        ).toThrow("at most 4 images");
        expect(() =>
            conferenceStore.addComment(paper.id, { ...at, text: "x" }, [{ ...screenshot, mimeType: "application/pdf" }], advisor)
        ).toThrow("PNG, JPEG, GIF or WebP");
        // An SVG is an image, but one that can carry script.
        expect(() =>
            conferenceStore.addComment(paper.id, { ...at, text: "x" }, [{ ...screenshot, mimeType: "image/svg+xml" }], advisor)
        ).toThrow("PNG, JPEG, GIF or WebP");
        expect(() =>
            conferenceStore.addComment(paper.id, { ...at, text: "x" }, [{ ...screenshot, size: 6 * 1024 * 1024 }], advisor)
        ).toThrow("5 MB");

        expect(conferenceStore.deleteComment(paper.id, imageOnly.id, advisor).removedFileIds).toEqual(
            imageOnly.attachments.map((attachment) => attachment.id)
        );
    });

    it("deletes a comment only while nobody has replied to it", () => {
        const conference = createRivf();
        const paper = createPaperA(conference.id);
        const { version } = conferenceStore.submitVersion(paper.id, pdf(), "", studentA, BEFORE_DEADLINE);
        const at = { versionId: version.id, page: 1, x: 0.5, y: 0.5 };
        const question = conferenceStore.addComment(paper.id, { ...at, text: "Why?" }, [], advisor);
        const answer = conferenceStore.addComment(paper.id, { ...at, text: "Because.", parentId: question.id }, [], studentA);

        expect(() => conferenceStore.deleteComment(paper.id, question.id, advisor)).toThrow(
            expect.objectContaining({ code: "COMMENT_HAS_REPLIES", status: 409 })
        );
        expect(conferenceStore.getPaper(paper.id, advisor).paper.comments).toHaveLength(2);

        conferenceStore.deleteComment(paper.id, answer.id, studentA);
        conferenceStore.deleteComment(paper.id, question.id, advisor);
        expect(conferenceStore.getPaper(paper.id, advisor).paper.comments).toHaveLength(0);
    });

    it("refuses to attach one project to two papers", () => {
        const conference = createRivf();
        createGroup(conference.id, "Nhóm A", [studentA]);
        createGroup(conference.id, "Nhóm B", [studentB]);
        const input = { projectId: "project-a", title: "" };
        conferenceStore.createPaper(conference.id, input, studentA);
        expect(() => conferenceStore.createPaper(conference.id, input, studentB)).toThrow("already attached");
    });

    it("lets the group rename its paper", () => {
        const conference = createRivf();
        const paper = createPaperA(conference.id);

        expect(conferenceStore.updatePaper(paper.id, { title: "  Paper A v2 " }, studentA).title).toBe("Paper A v2");
        expect(() => conferenceStore.updatePaper(paper.id, { title: " " }, studentA)).toThrow("cannot be empty");
        expect(() => conferenceStore.updatePaper(paper.id, { title: "X" }, advisor)).toThrow(expect.objectContaining({ status: 403 }));
    });

    it("lets the group withdraw a paper until it is submitted, and an administrator at any time", () => {
        const conference = createRivf();
        const draft = createPaperA(conference.id);

        expect(() => conferenceStore.assertProjectDeletable("project-a")).not.toThrow();
        expect(conferenceStore.removePaper(draft.id, studentA)).toEqual({ removedFileIds: [] });
        expect(conferenceStore.getConference(conference.id, advisor).papers).toEqual([]);
        expect(conferenceStore.listNotifications(advisor)[0]).toMatchObject({ title: "The paper “Paper A” was removed" });

        const submitted = conferenceStore.createPaper(conference.id, { projectId: "project-b", title: "Paper B" }, studentA);
        const { version } = conferenceStore.submitVersion(submitted.id, pdf(), "", studentA, BEFORE_DEADLINE);
        conferenceStore.review(submitted.id, "changes_requested", "", advisor, version.id);
        expect(() => conferenceStore.removePaper(submitted.id, studentA)).toThrow(expect.objectContaining({ status: 403 }));
        expect(() => conferenceStore.assertProjectDeletable("project-b")).toThrow(expect.objectContaining({ status: 409 }));

        expect(() => conferenceStore.removePaper(submitted.id, advisor)).toThrow(expect.objectContaining({ status: 403 }));
        expect(conferenceStore.removePaper(submitted.id, admin)).toEqual({ removedFileIds: [version.id] });
        expect(() => conferenceStore.assertProjectDeletable("project-b")).not.toThrow();
        expect(conferenceStore.listNotifications(studentA)[0]).toMatchObject({ title: "The paper “Paper B” was removed" });
    });

    it("keeps reviewers out of the groups they judge", () => {
        const conference = createRivf();
        const paper = createPaperA(conference.id);
        const conflict = expect.objectContaining({ code: "REVIEWER_IN_GROUP", status: 409 });
        expect(() => conferenceStore.addGroupMembers(paper.groupId, [advisor.email], admin)).toThrow(conflict);
        expect(() => conferenceStore.setReviewers(conference.id, [advisor.email, studentA.email], admin)).toThrow(conflict);
        const code = conferenceStore.getConference(conference.id, admin).groups[0].inviteCode!;
        expect(() => conferenceStore.joinByInvite(code, { ...advisor, academicRole: undefined })).toThrow(conflict);

        // Data from before this rule may still have someone in both places.
        const { version } = conferenceStore.submitVersion(paper.id, pdf(), "", studentA, BEFORE_DEADLINE);
        conferenceStore.getPaper(paper.id, admin).paper.memberEmails.push(advisor.email);
        expect(() => conferenceStore.review(paper.id, "approved", "", advisor, version.id)).toThrow(expect.objectContaining({ status: 403 }));
    });

    it("keeps a reviewer's votes when their account is created again", () => {
        const conference = createRivf();
        const first = createPaperA(conference.id);
        const { version } = conferenceStore.submitVersion(first.id, pdf(), "", studentA, BEFORE_DEADLINE);
        conferenceStore.review(first.id, "changes_requested", "", advisor, version.id);

        const approved = conferenceStore.review(first.id, "approved", "", { ...advisor, id: "advisor-2" }, version.id);
        expect(approved).toMatchObject({ status: "approved", reviews: [{ reviewer: { id: "advisor-2" }, currentlyAssigned: true }] });
    });

    describe("groups", () => {
        it("are created by the advisor with distinct names, and only a member can add a paper", () => {
            const conference = createRivf();
            const group = conferenceStore.createGroup(conference.id, " Nhóm A ", admin);

            expect(group).toMatchObject({ name: "Nhóm A", memberEmails: [], inviteCode: expect.any(String) });
            expect(() => conferenceStore.createGroup(conference.id, "nhóm a", admin)).toThrow("already exists");
            expect(() => conferenceStore.createGroup(conference.id, "Nhóm B", stranger)).toThrow(expect.objectContaining({ status: 403 }));
            expect(() => conferenceStore.createPaper(conference.id, { projectId: "p", title: "" }, studentA)).toThrow("not in a group yet");
        });

        it("keeps student group management with Admin after an invitation", () => {
            const conference = createRivf({ memberEmails: [] });
            conferenceStore.joinByInvite(conference.inviteCode!, studentA);
            expect(() => conferenceStore.createGroup(conference.id, "Nhóm mới", studentA)).toThrow(expect.objectContaining({ status: 403 }));
            const group = conferenceStore.createGroup(conference.id, "Nhóm mới", admin);
            conferenceStore.addGroupMembers(group.id, [studentA.email, studentB.email], admin);
            conferenceStore.reload();
            expect(conferenceStore.getConference(conference.id, studentB).groups[0].memberEmails).toEqual([studentA.email, studentB.email]);
        });

        it("hand out join links that put a student in the conference and the group", () => {
            const conference = createRivf({ memberEmails: [] });
            const groupA = conferenceStore.createGroup(conference.id, "Nhóm A", admin);
            const groupB = conferenceStore.createGroup(conference.id, "Nhóm B", admin);

            expect(conferenceStore.getInvite(groupA.inviteCode!, stranger)).toMatchObject({ groupName: "Nhóm A", alreadyMember: false });
            conferenceStore.joinByInvite(groupA.inviteCode!, stranger);

            const detail = conferenceStore.getConference(conference.id, stranger);
            expect(detail.currentUserRole).toBe("student");
            // A student sees only their own group, without its join code.
            expect(detail.groups).toEqual([expect.objectContaining({ name: "Nhóm A", memberEmails: [stranger.email], inviteCode: null })]);
            expect(conferenceStore.getInvite(groupA.inviteCode!, stranger).alreadyMember).toBe(true);
            expect(() => conferenceStore.joinByInvite(groupB.inviteCode!, stranger)).toThrow("You are already in Nhóm A");

            conferenceStore.regenerateGroupInvite(groupA.id, admin);
            expect(() => conferenceStore.joinByInvite(groupA.inviteCode!, studentA)).toThrow("invalid or was replaced");
        });

        it("let members add people by e-mail, bringing newcomers into the conference, and only leave themselves", () => {
            const conference = createRivf();
            const group = createGroup(conference.id, "Nhóm A", [studentA]);
            const paper = conferenceStore.createPaper(conference.id, { projectId: "project-a", title: "Paper A" }, studentA);
            expect(conferenceStore.getConference(conference.id, studentA).ungroupedEmails).toEqual([studentB.email]);

            // Someone outside the conference joins it on the way, without the advisor.
            expect(() => conferenceStore.addGroupMembers(group.id, [stranger.email], studentA)).toThrow(expect.objectContaining({ status: 403 }));
            conferenceStore.addGroupMembers(group.id, [stranger.email], admin);
            expect(conferenceStore.getConference(conference.id, stranger).currentUserRole).toBe("student");
            expect(conferenceStore.getPaper(paper.id, stranger).paper.title).toBe("Paper A");
            expect(() => conferenceStore.addGroupMembers(group.id, [admin.email], admin)).toThrow("Lecturers do not belong");

            createGroup(conference.id, "Nhóm B", [studentB]);
            expect(() => conferenceStore.addGroupMembers(group.id, [studentB.email], admin)).toThrow("is already in Nhóm B");
            conferenceStore.removeGroupMember(conferenceStore.getConference(conference.id, studentB).groups[0].id, studentB.email, studentB);

            conferenceStore.addGroupMembers(group.id, [studentB.email], admin);
            // The group's papers follow its members.
            expect(conferenceStore.getPaper(paper.id, studentB).paper.memberEmails).toEqual([studentA.email, stranger.email, studentB.email]);
            expect(conferenceStore.listNotifications(studentB)[0]).toMatchObject({ title: "You were added to Nhóm A" });

            expect(() => conferenceStore.removeGroupMember(group.id, studentA.email, studentB)).toThrow(expect.objectContaining({ status: 403 }));
            conferenceStore.removeGroupMember(group.id, studentB.email, studentB);
            expect(() => conferenceStore.getPaper(paper.id, studentB)).toThrow();

            conferenceStore.addGroupMembers(group.id, [studentB.email], admin);
            conferenceStore.removeGroupMember(group.id, studentB.email, admin);
            expect(conferenceStore.getConference(conference.id, advisor).ungroupedEmails).toEqual([studentB.email]);
        });

        it("are renamed by the advisor or a member into their papers, and kept while they have papers", () => {
            const conference = createRivf();
            const paper = createPaperA(conference.id);
            const group = conferenceStore.getConference(conference.id, advisor).groups[0];

            conferenceStore.renameGroup(group.id, "Nhóm Alpha", admin);
            expect(conferenceStore.getPaper(paper.id, studentA).paper.groupName).toBe("Nhóm Alpha");
            expect(() => conferenceStore.renameGroup(group.id, "Nhóm Beta", studentA)).toThrow(expect.objectContaining({ status: 403 }));
            expect(conferenceStore.renameGroup(group.id, "Nhóm Beta", admin).name).toBe("Nhóm Beta");
            expect(() => conferenceStore.renameGroup(group.id, "X", studentB)).toThrow(expect.objectContaining({ status: 403 }));

            expect(() => conferenceStore.deleteGroup(group.id, admin)).toThrow("still has 1 paper");
            conferenceStore.removePaper(paper.id, admin);
            conferenceStore.deleteGroup(group.id, admin);
            expect(conferenceStore.getConference(conference.id, advisor).groups).toEqual([]);
        });

        it("leave with a student taken out of the conference", () => {
            const conference = createRivf();
            const group = createGroup(conference.id, "Nhóm A", [studentA, studentB]);

            conferenceStore.setMembers(conference.id, [studentB.email], admin);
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

            expect(conferenceStore.remindGroup(group.id, "", admin)).toEqual({ notified: 1 });
            expect(conferenceStore.listNotifications(studentA)[0]).toMatchObject({
                title: "Reminder: Nhóm A",
                body: expect.stringContaining("Deadline: 2026-12-01"),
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

            const { groups, papers } = conferenceStore.getConference("c1", admin);
            expect(groups).toEqual([expect.objectContaining({ name: "Nhóm A", memberEmails: [studentA.email, studentB.email] })]);
            expect(papers.map((paper) => paper.groupId)).toEqual([groups[0].id, groups[0].id]);
            expect(papers.every((paper) => paper.memberEmails.length === 2)).toBe(true);
        });
    });
});
