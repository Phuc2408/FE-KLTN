import type { IUser } from "@/types/base.type";
import { canCreateConference } from "@/lib/permissions";
import {
    COMMENT_IMAGE_TYPES,
    MAX_COMMENT_IMAGE_BYTES,
    MAX_COMMENT_IMAGES,
    type AppNotification,
    type CommentAttachment,
    type Conference,
    type ConferenceGroup,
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
    type PaperLink,
    type PaperVersion,
    type ReviewDecision,
    type UpdatePaperInput,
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

/** Stored with its join code; students are handed it without. */
interface StoredGroup extends ConferenceGroup {
    inviteCode: string;
}

interface MockConferenceDb {
    conferences: Conference[];
    groups: StoredGroup[];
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

const emptyDb = (): MockConferenceDb => ({ conferences: [], groups: [], papers: [], notifications: [] });

/**
 * Papers saved before groups existed carried their own group name and members.
 * Turn each conference's distinct names into groups, members merged.
 */
const migrateToGroups = (state: MockConferenceDb) => {
    state.groups ??= [];
    for (const paper of state.papers) {
        if (paper.groupId) continue;
        let group = state.groups.find(
            (item) => item.conferenceId === paper.conferenceId && item.name === paper.groupName
        );
        if (!group) {
            group = {
                id: uid(),
                conferenceId: paper.conferenceId,
                name: paper.groupName || "Nhóm chưa đặt tên",
                memberEmails: [],
                inviteCode: inviteCode(),
                createdAt: paper.createdAt,
            };
            state.groups.push(group);
        }
        group.memberEmails = uniqueEmails([...group.memberEmails, ...paper.memberEmails]);
        paper.groupId = group.id;
    }
    for (const paper of state.papers) {
        const group = state.groups.find((item) => item.id === paper.groupId);
        if (group) {
            paper.groupName = group.name;
            paper.memberEmails = [...group.memberEmails];
        }
    }
};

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
                migrateToGroups(parsed);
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

const groupsIn = (conferenceId: string) => load().groups.filter((group) => group.conferenceId === conferenceId);

const groupOfMember = (conferenceId: string, email: string) =>
    groupsIn(conferenceId).find((group) => group.memberEmails.includes(normalizeEmail(email))) ?? null;

/** Students of the conference who are in no group yet. */
const ungroupedIn = (conference: Conference) => {
    const grouped = new Set(groupsIn(conference.id).flatMap((group) => group.memberEmails));
    return conference.memberEmails.filter((email) => !grouped.has(email));
};

/** The join code is the advisor's to hand out; members see the group without it. */
const groupForRole = (group: StoredGroup, role: ConferenceRole): ConferenceGroup => ({
    ...group,
    memberEmails: [...group.memberEmails],
    inviteCode: role === "advisor" ? group.inviteCode : null,
});

/** Papers carry their group's name and members; refresh them whenever the group changes. */
const syncGroupPapers = (group: StoredGroup) => {
    for (const paper of load().papers) {
        if (paper.groupId === group.id) {
            paper.groupName = group.name;
            paper.memberEmails = [...group.memberEmails];
        }
    }
};

/** The advisor, or a member of the group, reaches it here. */
const requireGroup = (groupId: string, user: IUser) => {
    const group = load().groups.find((item) => item.id === groupId);
    if (!group) {
        throw notFound("Không tìm thấy nhóm.");
    }

    const { conference, role } = requireConference(group.conferenceId, user);
    if (role === "student" && !group.memberEmails.includes(normalizeEmail(user.email))) {
        throw forbidden("Bạn không thuộc nhóm này.");
    }
    return { conference, group, role };
};

/** A join code is either the conference's or one of its groups'. */
const findInvite = (code: string) => {
    const state = load();
    const group = state.groups.find((item) => item.inviteCode === code) ?? null;
    const conference = state.conferences.find((item) =>
        group ? item.id === group.conferenceId : item.inviteCode === code
    );
    if (!conference) {
        throw notFound("Link mời không hợp lệ hoặc đã bị đổi.");
    }
    return { conference, group };
};

const cleanGroupName = (conferenceId: string, name: string, exceptId?: string) => {
    const trimmed = name.trim();
    if (!trimmed) {
        throw new Error("Tên nhóm không được để trống.");
    }
    if (groupsIn(conferenceId).some((group) => group.id !== exceptId && group.name.toLowerCase() === trimmed.toLowerCase())) {
        throw new Error(`Đã có nhóm tên “${trimmed}”.`);
    }
    return trimmed;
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

    /** Drops the copy in memory so the next call reads storage again, e.g. after another tab wrote to it. */
    reload() {
        db = null;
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
        const self = normalizeEmail(user.email);
        const groups = groupsIn(conferenceId)
            .filter((group) => role === "advisor" || group.memberEmails.includes(self))
            .sort((first, second) => first.name.localeCompare(second.name, "vi"))
            .map((group) => groupForRole(group, role));

        return {
            conference: forRole(conference, role),
            groups,
            papers,
            ungroupedEmails: ungroupedIn(conference),
            currentUserRole: role,
        };
    },

    setMembers(conferenceId: string, emails: string[], user: IUser): Conference {
        const conference = requireAdvisor(conferenceId, user, "Chỉ người hướng dẫn mới quản lý được thành viên.");
        const next = uniqueEmails(emails).filter((email) => email !== conference.advisor.email);
        const added = next.filter((email) => !conference.memberEmails.includes(email));

        conference.memberEmails = next;
        // Someone taken out of the conference leaves their group too.
        for (const group of groupsIn(conferenceId)) {
            const kept = group.memberEmails.filter((email) => next.includes(email));
            if (kept.length !== group.memberEmails.length) {
                group.memberEmails = kept;
                syncGroupPapers(group);
            }
        }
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
        const { conference, group } = findInvite(code);
        const role = roleIn(conference, user);
        const inGroup = group ? group.memberEmails.includes(normalizeEmail(user.email)) : true;

        return {
            conferenceId: conference.id,
            name: conference.name,
            advisorName: conference.advisor.name,
            deadline: conference.deadline,
            alreadyMember: role === "advisor" || (role !== null && inGroup),
            groupName: group?.name ?? null,
        };
    },

    /**
     * Joins the conference through its link, or through a group's link, which
     * also puts the student in that group unless they already have another.
     */
    joinByInvite(code: string, user: IUser) {
        const { conference, group } = findInvite(code);
        const role = roleIn(conference, user);
        if (role === "advisor") {
            return { conferenceId: conference.id };
        }

        const person = toPerson(user);
        const current = groupOfMember(conference.id, person.email);
        if (group && current && current.id !== group.id) {
            throw new Error(`Bạn đã thuộc ${current.name} trong hội nghị này. Nhờ thầy/cô chuyển nhóm nếu cần.`);
        }

        if (!role) {
            conference.memberEmails.push(person.email);
            notify(
                [conference.advisor.email],
                `${person.name} đã tham gia ${conference.name}`,
                `${person.email} tham gia qua link mời${group ? ` của ${group.name}` : ''}.`,
                `/conferences/${conference.id}`
            );
        }
        if (group && !current) {
            notify(
                group.memberEmails,
                `${person.name} đã vào ${group.name}`,
                `${person.email} tham gia nhóm qua link mời.`,
                `/conferences/${conference.id}`
            );
            group.memberEmails.push(person.email);
            syncGroupPapers(group);
        }
        persist();

        return { conferenceId: conference.id };
    },

    // ------------------------------------------------------------------ groups

    createGroup(conferenceId: string, name: string, user: IUser): ConferenceGroup {
        const { conference, role } = requireConference(conferenceId, user);
        const self = normalizeEmail(user.email);
        if (role === "student" && groupOfMember(conferenceId, self)) {
            throw new Error("Bạn đã thuộc một nhóm trong hội nghị này.");
        }
        const group: StoredGroup = {
            id: uid(),
            conferenceId,
            name: cleanGroupName(conferenceId, name),
            memberEmails: role === "student" ? [self] : [],
            inviteCode: inviteCode(),
            createdAt: new Date().toISOString(),
        };
        load().groups.push(group);
        if (role === "student") {
            notify([conference.advisor.email], `${toPerson(user).name} đã tạo ${group.name}`,
                `${self} đã tạo nhóm trong ${conference.name}.`, `/conferences/${conferenceId}`);
        }
        persist();
        return groupForRole(group, role);
    },

    /** The advisor or any member renames the group. */
    renameGroup(groupId: string, name: string, user: IUser): ConferenceGroup {
        const { group, role } = requireGroup(groupId, user);
        group.name = cleanGroupName(group.conferenceId, name, group.id);
        syncGroupPapers(group);
        persist();
        return groupForRole(group, role);
    },

    /** A group with papers is kept: withdraw them first, so no work disappears with it. */
    deleteGroup(groupId: string, user: IUser) {
        const { group, role } = requireGroup(groupId, user);
        if (role !== "advisor") {
            throw forbidden("Chỉ người hướng dẫn mới xoá được nhóm.");
        }
        const paperCount = load().papers.filter((paper) => paper.groupId === groupId).length;
        if (paperCount > 0) {
            throw new Error(`${group.name} còn ${paperCount} bài. Gỡ các bài khỏi hội nghị trước khi xoá nhóm.`);
        }
        const state = load();
        state.groups = state.groups.filter((item) => item.id !== groupId);
        persist();
    },

    regenerateGroupInvite(groupId: string, user: IUser): ConferenceGroup {
        const { group, role } = requireGroup(groupId, user);
        if (role !== "advisor") {
            throw forbidden("Chỉ người hướng dẫn mới đổi được link mời nhóm.");
        }
        group.inviteCode = inviteCode();
        persist();
        return groupForRole(group, role);
    },

    /**
     * The advisor or a member adds people by e-mail. Someone not yet in the
     * conference joins it on the way, so a group can bring in a collaborator
     * without waiting for the advisor; someone in another group must leave it first.
     */
    addGroupMembers(groupId: string, emails: string[], user: IUser): ConferenceGroup {
        const { conference, group, role } = requireGroup(groupId, user);
        const wanted = uniqueEmails(emails).filter((email) => !group.memberEmails.includes(email));
        if (wanted.includes(conference.advisor.email)) {
            throw new Error("Người hướng dẫn không thuộc nhóm nào.");
        }
        const taken = wanted
            .map((email) => ({ email, other: groupOfMember(conference.id, email) }))
            .filter(({ other }) => other !== null);
        if (taken.length > 0) {
            throw new Error(taken.map(({ email, other }) => `${email} đã thuộc ${other?.name}`).join(", ") + ".");
        }

        const newcomers = wanted.filter((email) => !conference.memberEmails.includes(email));
        conference.memberEmails.push(...newcomers);
        if (newcomers.length > 0 && role === "student") {
            notify(
                [conference.advisor.email],
                `${group.name} thêm ${newcomers.length} người vào ${conference.name}`,
                `${toPerson(user).name} đã thêm ${newcomers.join(", ")}.`,
                `/conferences/${conference.id}`
            );
        }

        group.memberEmails.push(...wanted);
        syncGroupPapers(group);
        notify(
            wanted,
            `Bạn được thêm vào ${group.name}`,
            `${toPerson(user).name} thêm bạn vào ${group.name} của ${conference.name}.`,
            `/conferences/${conference.id}`
        );
        persist();
        return groupForRole(group, role);
    },

    /** The advisor takes anyone out; a student can only leave. */
    removeGroupMember(groupId: string, email: string, user: IUser): ConferenceGroup {
        const { conference, group, role } = requireGroup(groupId, user);
        const target = normalizeEmail(email);
        if (role === "student" && target !== normalizeEmail(user.email)) {
            throw forbidden("Chỉ người hướng dẫn mới bỏ được thành viên khác khỏi nhóm.");
        }

        group.memberEmails = group.memberEmails.filter((item) => item !== target);
        syncGroupPapers(group);
        if (role === "advisor") {
            notify([target], `Bạn đã được chuyển khỏi ${group.name}`, `${conference.advisor.name} cập nhật nhóm trong ${conference.name}.`, `/conferences/${conference.id}`);
        }
        persist();
        return groupForRole(group, role);
    },

    /** The advisor nudges a group, e.g. one that has not submitted yet. */
    remindGroup(groupId: string, note: string, user: IUser) {
        const { conference, group, role } = requireGroup(groupId, user);
        if (role !== "advisor") {
            throw forbidden("Chỉ người hướng dẫn mới gửi nhắc nhở.");
        }

        const deadline = conference.deadline ? ` Hạn nộp: ${conference.deadline}.` : "";
        notify(
            group.memberEmails,
            `Nhắc nhở: ${group.name}`,
            `${note.trim() || `${conference.advisor.name} nhắc nhóm hoàn thiện và gửi bài.`}${deadline}`,
            `/conferences/${conference.id}`
        );
        persist();
        return { notified: group.memberEmails.length };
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
        state.groups = state.groups.filter((group) => group.conferenceId !== conferenceId);
        state.papers = state.papers.filter((paper) => paper.conferenceId !== conferenceId);
        persist();
        return { removedFileIds };
    },

    /** A paper belongs to its author's group, and so to every member of it. */
    createPaper(conferenceId: string, input: CreatePaperInput, user: IUser): Paper {
        const { conference, role } = requireConference(conferenceId, user);
        const state = load();

        if (role !== "student") {
            throw forbidden("Chỉ sinh viên trong nhóm mới thêm được bài.");
        }
        const group = groupOfMember(conferenceId, user.email);
        if (!group) {
            throw new Error("Bạn chưa thuộc nhóm nào. Mở link mời nhóm thầy/cô gửi, hoặc nhờ bạn cùng nhóm thêm bạn vào.");
        }
        if (!input.projectId) {
            throw new Error("Hãy chọn project chứa bài viết.");
        }
        if (state.papers.some((paper) => paper.projectId === input.projectId)) {
            throw new Error("Project này đã được gắn vào một bài khác.");
        }

        const now = new Date().toISOString();
        const paper: Paper = {
            id: uid(),
            conferenceId,
            groupId: group.id,
            projectId: input.projectId,
            title: input.title.trim() || "Bài chưa đặt tên",
            groupName: group.name,
            memberEmails: [...group.memberEmails],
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
        notify(
            group.memberEmails.filter((email) => email !== normalizeEmail(user.email)),
            `${group.name} có bài mới`,
            `${toPerson(user).name} thêm “${paper.title}” vào ${conference.name}.`,
            `/conferences/${conference.id}`
        );
        persist();
        return paper;
    },

    /** The group renames its paper; members are managed on the group. */
    updatePaper(paperId: string, input: UpdatePaperInput, user: IUser): Paper {
        const { paper, role } = requirePaper(paperId, user);
        if (role !== "student") {
            throw forbidden("Chỉ nhóm tác giả mới sửa được thông tin bài.");
        }

        const title = input.title.trim();
        if (!title) {
            throw new Error("Tên bài không được để trống.");
        }
        paper.title = title;
        paper.updatedAt = new Date().toISOString();
        persist();
        return paper;
    },

    /**
     * Takes a paper out of the conference; its LaTeX project is untouched. The
     * group may do this until the paper is approved, the advisor at any time.
     */
    removePaper(paperId: string, user: IUser) {
        const { conference, paper, role } = requirePaper(paperId, user);
        if (role === "student" && (paper.status === "approved" || paper.status === "completed")) {
            throw forbidden("Bài đã được duyệt, chỉ người hướng dẫn mới gỡ được.");
        }

        const state = load();
        state.papers = state.papers.filter((item) => item.id !== paperId);
        const recipients = role === "advisor" ? paper.memberEmails : [conference.advisor.email];
        notify(
            recipients,
            `Bài “${paper.title}” đã bị gỡ`,
            `${toPerson(user).name} đã gỡ bài khỏi ${conference.name}.`,
            `/conferences/${conference.id}`
        );
        persist();

        return {
            removedFileIds: [
                ...paper.versions.map((version) => version.id),
                ...paper.comments.flatMap((comment) => comment.attachments.map((attachment) => attachment.id)),
            ],
        };
    },

    /**
     * Which of the caller's projects are papers, and where: lets the project
     * list name the conference and warn before a delete takes the paper with it.
     */
    listPaperLinks(user: IUser): PaperLink[] {
        const { conferences, papers } = load();
        return papers.flatMap((paper) => {
            const conference = conferences.find((item) => item.id === paper.conferenceId);
            const role = conference ? roleIn(conference, user) : null;
            if (!conference || !role || !canSeePaper(paper, role, user)) {
                return [];
            }
            return [{
                projectId: paper.projectId,
                paperId: paper.id,
                paperTitle: paper.title,
                status: paper.status,
                conferenceId: conference.id,
                conferenceName: conference.name,
                groupName: paper.groupName,
            }];
        });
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
        if (images.some((image) => !COMMENT_IMAGE_TYPES.includes(image.mimeType))) {
            throw new Error("Chỉ đính kèm được ảnh PNG, JPEG, GIF hoặc WebP.");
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
