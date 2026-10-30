import type { IUser } from "@/types/base.type";
import { canCreateConference } from "@/lib/permissions";
import {
    MAX_COMMENT_IMAGE_BYTES,
    MAX_COMMENT_IMAGES,
    type AppNotification,
    type CommentAttachment,
    type Conference,
    type ConferenceInvite,
    type ConferencePerson,
    type ConferenceRole,
    type ConferenceSettingsInput,
    type ConferenceSummary,
    type CreateCommentInput,
    type CreateConferenceInput,
    type CreatePaperInput,
    type Paper,
    type PaperComment,
    type PaperEventType,
    type PaperVersion,
    type ReviewDecision,
} from "@/features/conferences/types/conference.type";

/**
 * Mock backend for the conference review workflow. Metadata persists to
 * localStorage; the files themselves (PDF versions, comment images) live in
 * `file-vault` (IndexedDB) because they are far too large for localStorage.
 *
 * The store is shared by every account signed in on this browser, which is
 * what lets one machine demo the advisor ↔ student loop by switching accounts.
 * Notifications stand in for the e-mails the real backend would send.
 */

interface StoredNotification extends AppNotification {
    recipientEmail: string;
}

interface MockConferenceDb {
    conferences: Conference[];
    papers: Paper[];
    notifications: StoredNotification[];
}

const STORAGE_KEY = "kltn-mock-conferences-v1";
const MAX_NOTIFICATIONS_PER_USER = 50;

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

const inviteCode = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);

const normalizeEmail = (email: string) => email.trim().toLowerCase();

const uniqueEmails = (emails: string[]) =>
    Array.from(new Set(emails.map(normalizeEmail).filter((email) => email.includes("@"))));

const toPerson = (user: IUser): ConferencePerson => ({
    id: user.id,
    name: [user.first_name, user.last_name].filter(Boolean).join(" ") || user.email,
    email: normalizeEmail(user.email),
});

const emptyDb = (): MockConferenceDb => ({ conferences: [], papers: [], notifications: [] });

let db: MockConferenceDb | null = null;

const load = (): MockConferenceDb => {
    if (db) {
        return db;
    }

    if (typeof window !== "undefined") {
        try {
            const raw = window.localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw) as MockConferenceDb;
                // Rows saved before templates, constraints and invite links existed.
                parsed.notifications ??= [];
                parsed.conferences.forEach((conference) => {
                    conference.maxPages ??= null;
                    conference.templateId ??= "article";
                    conference.templateName ??= "Article (cơ bản)";
                    conference.templateContent ??= "";
                    conference.inviteCode ??= inviteCode();
                });
                parsed.papers.forEach((paper) =>
                    paper.comments.forEach((comment) => {
                        comment.attachments ??= [];
                    })
                );
                db = parsed;
                return db;
            }
        } catch {
            // Corrupted payload: start over.
        }
    }

    db = emptyDb();
    return db;
};

const persist = () => {
    if (typeof window === "undefined" || !db) {
        return;
    }

    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
        // Quota exceeded — keep working in memory.
    }
};

const forbidden = (message = "Bạn không có quyền thực hiện thao tác này.") =>
    Object.assign(new Error(message), { status: 403 });

const notFound = (message: string) => Object.assign(new Error(message), { status: 404 });

const roleIn = (conference: Conference, user: IUser): ConferenceRole | null => {
    if (conference.advisor.id === user.id && canCreateConference(user)) {
        return "advisor";
    }
    return conference.memberEmails.includes(normalizeEmail(user.email)) ? "student" : null;
};

/** The invite code is the advisor's secret; students only ever see the link. */
const forRole = (conference: Conference, role: ConferenceRole): Conference =>
    role === "advisor" ? conference : { ...conference, inviteCode: null };

const requireConference = (conferenceId: string, user: IUser) => {
    const conference = load().conferences.find((item) => item.id === conferenceId);
    if (!conference) {
        throw notFound("Không tìm thấy hội nghị.");
    }

    const role = roleIn(conference, user);
    if (!role) {
        throw forbidden("Bạn không thuộc hội nghị này.");
    }

    return { conference, role };
};

const requireAdvisor = (conferenceId: string, user: IUser, message: string) => {
    const result = requireConference(conferenceId, user);
    if (result.role !== "advisor") {
        throw forbidden(message);
    }
    return result.conference;
};

const canSeePaper = (paper: Paper, role: ConferenceRole, user: IUser) =>
    role === "advisor" || paper.memberEmails.includes(normalizeEmail(user.email));

const requirePaper = (paperId: string, user: IUser) => {
    const paper = load().papers.find((item) => item.id === paperId);
    if (!paper) {
        throw notFound("Không tìm thấy bài.");
    }

    const { conference, role } = requireConference(paper.conferenceId, user);
    if (!canSeePaper(paper, role, user)) {
        throw forbidden("Bài này thuộc nhóm khác.");
    }

    return { conference, paper, role };
};

const pushEvent = (
    paper: Paper,
    type: PaperEventType,
    user: IUser,
    note = "",
    versionNumber: number | null = null
) => {
    const at = new Date().toISOString();
    paper.history.push({ id: uid(), type, at, by: toPerson(user), note, versionNumber });
    paper.updatedAt = at;
};

const notify = (recipients: string[], title: string, body: string, href: string) => {
    const state = load();
    const createdAt = new Date().toISOString();

    for (const recipientEmail of uniqueEmails(recipients)) {
        state.notifications.unshift({ id: uid(), recipientEmail, title, body, href, createdAt, read: false });
    }

    const perUser = new Map<string, number>();
    state.notifications = state.notifications.filter((item) => {
        const count = (perUser.get(item.recipientEmail) ?? 0) + 1;
        perUser.set(item.recipientEmail, count);
        return count <= MAX_NOTIFICATIONS_PER_USER;
    });
};

const paperHref = (paper: Paper) => `/conferences/${paper.conferenceId}/papers/${paper.id}`;

const latestVersion = (paper: Paper) => paper.versions[paper.versions.length - 1] ?? null;

/** The deadline day counts in full: submissions close at 23:59:59 local time. */
const isPastDeadline = (deadline: string | null, now = Date.now()) =>
    Boolean(deadline) && now > new Date(`${deadline}T23:59:59`).getTime();

const cleanSettings = (input: ConferenceSettingsInput) => {
    const name = input.name.trim();
    if (!name) {
        throw new Error("Tên hội nghị không được để trống.");
    }

    const maxPages = input.maxPages ? Math.floor(Number(input.maxPages)) : null;
    if (maxPages !== null && (!Number.isFinite(maxPages) || maxPages < 1)) {
        throw new Error("Số trang tối đa phải là số nguyên dương.");
    }

    return {
        name,
        description: input.description.trim(),
        website: input.website.trim(),
        deadline: input.deadline || null,
        maxPages,
        templateId: input.templateId,
        templateName: input.templateName.trim() || "Template riêng",
        templateContent: input.templateContent,
    };
};

export const conferenceStore = {
    reset() {
        db = emptyDb();
        persist();
    },

    listConferences(user: IUser): ConferenceSummary[] {
        const { conferences, papers } = load();

        return conferences
            .map((conference) => ({ conference, role: roleIn(conference, user) }))
            .filter((entry): entry is { conference: Conference; role: ConferenceRole } => entry.role !== null)
            .map(({ conference, role }) => {
                const visible = papers.filter(
                    (paper) => paper.conferenceId === conference.id && canSeePaper(paper, role, user)
                );
                return {
                    ...forRole(conference, role),
                    paperCount: visible.length,
                    pendingCount: visible.filter((paper) => paper.status === "submitted").length,
                    approvedCount: visible.filter(
                        (paper) => paper.status === "approved" || paper.status === "completed"
                    ).length,
                    currentUserRole: role,
                };
            })
            .sort((first, second) => second.createdAt.localeCompare(first.createdAt));
    },

    createConference(input: CreateConferenceInput, user: IUser): Conference {
        if (!canCreateConference(user)) {
            throw forbidden("Chỉ giảng viên hoặc quản trị viên mới được tạo hội nghị.");
        }

        const advisor = toPerson(user);
        const conference: Conference = {
            id: uid(),
            ...cleanSettings(input),
            inviteCode: inviteCode(),
            advisor,
            memberEmails: uniqueEmails(input.memberEmails).filter((email) => email !== advisor.email),
            createdAt: new Date().toISOString(),
        };

        load().conferences.push(conference);
        notify(
            conference.memberEmails,
            `Bạn được mời vào ${conference.name}`,
            `${advisor.name} đã thêm bạn vào hội nghị.`,
            `/conferences/${conference.id}`
        );
        persist();
        return conference;
    },

    updateConference(conferenceId: string, input: ConferenceSettingsInput, user: IUser): Conference {
        const conference = requireAdvisor(conferenceId, user, "Chỉ người hướng dẫn mới sửa được cài đặt.");
        Object.assign(conference, cleanSettings(input));
        persist();
        return conference;
    },

    getConference(conferenceId: string, user: IUser) {
        const { conference, role } = requireConference(conferenceId, user);
        const papers = load()
            .papers.filter((paper) => paper.conferenceId === conferenceId && canSeePaper(paper, role, user))
            .sort((first, second) => second.updatedAt.localeCompare(first.updatedAt));

        return { conference: forRole(conference, role), papers, currentUserRole: role };
    },

    setMembers(conferenceId: string, emails: string[], user: IUser): Conference {
        const conference = requireAdvisor(conferenceId, user, "Chỉ người hướng dẫn mới quản lý được thành viên.");
        const next = uniqueEmails(emails).filter((email) => email !== conference.advisor.email);
        const added = next.filter((email) => !conference.memberEmails.includes(email));

        conference.memberEmails = next;
        notify(
            added,
            `Bạn được mời vào ${conference.name}`,
            `${conference.advisor.name} đã thêm bạn vào hội nghị.`,
            `/conferences/${conference.id}`
        );
        persist();
        return conference;
    },

    /** Issues a new join link; the old one stops working. */
    regenerateInvite(conferenceId: string, user: IUser): Conference {
        const conference = requireAdvisor(conferenceId, user, "Chỉ người hướng dẫn mới đổi được link mời.");
        conference.inviteCode = inviteCode();
        persist();
        return conference;
    },

    getInvite(code: string, user: IUser): ConferenceInvite {
        const conference = load().conferences.find((item) => item.inviteCode === code);
        if (!conference) {
            throw notFound("Link mời không hợp lệ hoặc đã bị đổi.");
        }

        return {
            conferenceId: conference.id,
            name: conference.name,
            advisorName: conference.advisor.name,
            deadline: conference.deadline,
            alreadyMember: roleIn(conference, user) !== null,
        };
    },

    joinByInvite(code: string, user: IUser) {
        const conference = load().conferences.find((item) => item.inviteCode === code);
        if (!conference) {
            throw notFound("Link mời không hợp lệ hoặc đã bị đổi.");
        }

        if (!roleIn(conference, user)) {
            const person = toPerson(user);
            conference.memberEmails.push(person.email);
            notify(
                [conference.advisor.email],
                `${person.name} đã tham gia ${conference.name}`,
                `${person.email} tham gia qua link mời.`,
                `/conferences/${conference.id}`
            );
            persist();
        }

        return { conferenceId: conference.id };
    },

    deleteConference(conferenceId: string, user: IUser) {
        requireAdvisor(conferenceId, user, "Chỉ người hướng dẫn mới xoá được hội nghị.");

        const state = load();
        const removedFileIds = state.papers
            .filter((paper) => paper.conferenceId === conferenceId)
            .flatMap((paper) => [
                ...paper.versions.map((version) => version.id),
                ...paper.comments.flatMap((comment) => comment.attachments.map((attachment) => attachment.id)),
            ]);
        state.conferences = state.conferences.filter((item) => item.id !== conferenceId);
        state.papers = state.papers.filter((paper) => paper.conferenceId !== conferenceId);
        persist();
        return { removedFileIds };
    },

    createPaper(conferenceId: string, input: CreatePaperInput, user: IUser): Paper {
        const { conference } = requireConference(conferenceId, user);
        const state = load();

        if (!input.projectId) {
            throw new Error("Hãy chọn project chứa bài viết.");
        }
        if (state.papers.some((paper) => paper.projectId === input.projectId)) {
            throw new Error("Project này đã được gắn vào một bài khác.");
        }

        const allowed = new Set(conference.memberEmails);
        const self = normalizeEmail(user.email);
        const members = uniqueEmails([self, ...input.memberEmails]).filter(
            (email) => email === self || allowed.has(email)
        );
        const now = new Date().toISOString();
        const paper: Paper = {
            id: uid(),
            conferenceId,
            projectId: input.projectId,
            title: input.title.trim() || "Bài chưa đặt tên",
            groupName: input.groupName.trim() || `Nhóm ${toPerson(user).name}`,
            memberEmails: members,
            status: "draft",
            versions: [],
            comments: [],
            history: [],
            approvedVersionId: null,
            createdAt: now,
            updatedAt: now,
        };
        pushEvent(paper, "created", user);

        state.papers.push(paper);
        persist();
        return paper;
    },

    getPaper(paperId: string, user: IUser) {
        const { conference, paper, role } = requirePaper(paperId, user);
        return { conference: forRole(conference, role), paper, currentUserRole: role };
    },

    /** Anyone who can open the project in the editor reaches its paper through here. */
    getPaperByProject(projectId: string, user: IUser) {
        const paper = load().papers.find((item) => item.projectId === projectId);
        const conference = paper && load().conferences.find((item) => item.id === paper.conferenceId);
        const role = conference ? roleIn(conference, user) : null;
        if (!paper || !conference || !role) {
            return { conference: null, paper: null, currentUserRole: null };
        }

        return { conference: forRole(conference, role), paper, currentUserRole: role };
    },

    /**
     * Saves a version after checking the conference constraints. The page
     * count comes from the client here; the real backend should count it from
     * the uploaded PDF itself.
     */
    submitVersion(
        paperId: string,
        file: { fileName: string; size: number; pageCount: number | null },
        note: string,
        user: IUser,
        now = Date.now()
    ): { paper: Paper; version: PaperVersion } {
        const { conference, paper, role } = requirePaper(paperId, user);
        if (role !== "student") {
            throw forbidden("Chỉ nhóm tác giả mới gửi bài.");
        }
        if (paper.status === "completed") {
            throw new Error("Bài đã hoàn tất, không gửi thêm phiên bản được.");
        }
        if (isPastDeadline(conference.deadline, now)) {
            throw new Error(`Đã quá deadline (${conference.deadline}). Liên hệ thầy/cô để gia hạn.`);
        }
        if (conference.maxPages && file.pageCount && file.pageCount > conference.maxPages) {
            throw new Error(`Bài dài ${file.pageCount} trang, vượt giới hạn ${conference.maxPages} trang.`);
        }

        const version: PaperVersion = {
            id: uid(),
            number: paper.versions.length + 1,
            fileName: file.fileName,
            size: file.size,
            pageCount: file.pageCount,
            note: note.trim(),
            submittedAt: new Date(now).toISOString(),
            submittedBy: toPerson(user),
        };

        paper.versions.push(version);
        paper.status = "submitted";
        paper.approvedVersionId = null;
        pushEvent(paper, "submitted", user, version.note, version.number);
        notify(
            [conference.advisor.email],
            `${paper.groupName} gửi v${version.number}: ${paper.title}`,
            version.note || "Bài mới đang chờ bạn duyệt.",
            paperHref(paper)
        );
        persist();
        return { paper, version };
    },

    /** Returns the comment with fresh attachment ids; the caller stores the image bytes under them. */
    addComment(
        paperId: string,
        input: Omit<CreateCommentInput, "images">,
        images: Omit<CommentAttachment, "id">[],
        user: IUser
    ): PaperComment {
        const { paper, role } = requirePaper(paperId, user);
        const text = input.text.trim();
        if (!text && images.length === 0) {
            throw new Error("Hãy nhập góp ý hoặc đính kèm ảnh.");
        }
        if (images.length > MAX_COMMENT_IMAGES) {
            throw new Error(`Mỗi góp ý đính kèm tối đa ${MAX_COMMENT_IMAGES} ảnh.`);
        }
        if (images.some((image) => !image.mimeType.startsWith("image/"))) {
            throw new Error("Chỉ đính kèm được file ảnh.");
        }
        if (images.some((image) => image.size > MAX_COMMENT_IMAGE_BYTES)) {
            throw new Error(`Mỗi ảnh tối đa ${MAX_COMMENT_IMAGE_BYTES / 1024 / 1024}MB.`);
        }
        if (!paper.versions.some((version) => version.id === input.versionId)) {
            throw notFound("Không tìm thấy phiên bản.");
        }

        const clamp = (value: number) => Math.min(1, Math.max(0, Number(value) || 0));
        const comment: PaperComment = {
            id: uid(),
            versionId: input.versionId,
            page: Math.max(1, Math.floor(Number(input.page) || 1)),
            x: clamp(input.x),
            y: clamp(input.y),
            text,
            attachments: images.map((image) => ({ id: uid(), ...image })),
            author: toPerson(user),
            authorRole: role,
            createdAt: new Date().toISOString(),
            resolved: false,
        };

        paper.comments.push(comment);
        paper.updatedAt = comment.createdAt;
        persist();
        return comment;
    },

    setCommentResolved(paperId: string, commentId: string, resolved: boolean, user: IUser): PaperComment {
        const { paper } = requirePaper(paperId, user);
        const comment = paper.comments.find((item) => item.id === commentId);
        if (!comment) {
            throw notFound("Không tìm thấy góp ý.");
        }

        comment.resolved = resolved;
        persist();
        return comment;
    },

    deleteComment(paperId: string, commentId: string, user: IUser) {
        const { paper } = requirePaper(paperId, user);
        const comment = paper.comments.find((item) => item.id === commentId);
        if (!comment) {
            throw notFound("Không tìm thấy góp ý.");
        }
        if (comment.author.id !== user.id) {
            throw forbidden("Chỉ người viết mới xoá được góp ý.");
        }

        paper.comments = paper.comments.filter((item) => item.id !== commentId);
        persist();
        return { removedFileIds: comment.attachments.map((attachment) => attachment.id) };
    },

    getAttachment(paperId: string, attachmentId: string, user: IUser): CommentAttachment {
        const { paper } = requirePaper(paperId, user);
        const attachment = paper.comments
            .flatMap((comment) => comment.attachments)
            .find((item) => item.id === attachmentId);
        if (!attachment) {
            throw notFound("Không tìm thấy ảnh.");
        }
        return attachment;
    },

    review(paperId: string, decision: ReviewDecision, note: string, user: IUser): Paper {
        const { conference, paper, role } = requirePaper(paperId, user);
        if (role !== "advisor") {
            throw forbidden("Chỉ người hướng dẫn mới duyệt bài.");
        }

        const version = latestVersion(paper);
        if (!version || paper.status !== "submitted") {
            throw new Error("Bài chưa được gửi duyệt.");
        }

        paper.status = decision;
        paper.approvedVersionId = decision === "approved" ? version.id : null;
        pushEvent(paper, decision, user, note.trim(), version.number);

        const open = paper.comments.filter((comment) => comment.versionId === version.id && !comment.resolved);
        notify(
            paper.memberEmails,
            decision === "approved"
                ? `${conference.name}: thầy/cô đã duyệt v${version.number}`
                : `${conference.name}: thầy/cô yêu cầu sửa v${version.number}`,
            note.trim() || (open.length ? `${open.length} góp ý cần xử lý.` : paper.title),
            paperHref(paper)
        );
        persist();
        return paper;
    },

    /** Closes the loop once the advisor has downloaded the approved PDF. */
    completePaper(paperId: string, user: IUser): Paper {
        const { conference, paper, role } = requirePaper(paperId, user);
        if (role !== "advisor") {
            throw forbidden("Chỉ người hướng dẫn mới hoàn tất bài.");
        }
        if (paper.status === "completed") {
            return paper;
        }
        if (paper.status !== "approved") {
            throw new Error("Bài chưa được duyệt.");
        }

        const version = paper.versions.find((item) => item.id === paper.approvedVersionId);
        paper.status = "completed";
        pushEvent(paper, "completed", user, "", version?.number ?? null);
        notify(
            paper.memberEmails,
            `${conference.name}: bài đã hoàn tất`,
            `Thầy/cô đã tải bản final v${version?.number ?? "?"} để nộp.`,
            paperHref(paper)
        );
        persist();
        return paper;
    },

    listNotifications(user: IUser): AppNotification[] {
        const email = normalizeEmail(user.email);
        return load()
            .notifications.filter((item) => item.recipientEmail === email)
            .map(({ id, title, body, href, createdAt, read }) => ({ id, title, body, href, createdAt, read }));
    },

    /** Marks the given notifications read, or all of them when no ids are passed. */
    markNotificationsRead(ids: string[] | null, user: IUser) {
        const email = normalizeEmail(user.email);
        load().notifications.forEach((item) => {
            if (item.recipientEmail === email && (!ids || ids.includes(item.id))) {
                item.read = true;
            }
        });
        persist();
        return {};
    },
};
