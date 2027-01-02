import type { IUser } from "@/types/base.type";
import { canCreateConference, canReviewConference } from "@/lib/permissions";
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
                name: paper.groupName || "Untitled group",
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
                    conference.templateName ??= "Article (basic)";
                    conference.templateContent ??= "";
                    conference.inviteCode ??= inviteCode();
                    conference.createdBy ??= conference.advisor;
                    conference.reviewers ??= [{ email: conference.advisor.email, accountId: conference.advisor.id, name: conference.advisor.name }];
                });
                parsed.papers.forEach((paper) => {
                    if (!paper.reviews) {
                        const conference=parsed.conferences.find(item=>item.id===paper.conferenceId);
                        const version=paper.versions.find(item=>item.id===paper.approvedVersionId) ?? paper.versions.at(-1);
                        paper.reviews=conference && version && ['approved','completed','changes_requested'].includes(paper.status)
                            ? [{versionId:version.id,reviewer:conference.advisor,decision:paper.status==='changes_requested'?'changes_requested':'approved',note:'',decidedAt:paper.updatedAt,currentlyAssigned:true}] : [];
                    }
                    paper.externalSubmissions ??= [];
                    if (paper.status === 'completed' && !paper.externalSubmissions.length) {
                        paper.status = 'approved';
                        paper.history=paper.history.map(event=>event.type==='completed'?{...event,type:'legacy_downloaded',note:`${event.note} (Older record: PDF downloaded, not confirmed as submitted.)`}:event);
                    }
                    paper.comments.forEach((comment) => {
                        comment.attachments ??= [];
                        comment.parentId ??= null;
                    });
                });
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

const forbidden = (message = "You do not have permission to do this.") =>
    Object.assign(new Error(message), { status: 403 });

const notFound = (message: string) => Object.assign(new Error(message), { status: 404 });

const roleIn = (conference: Conference, user: IUser): ConferenceRole | null => {
    if (canCreateConference(user)) return 'admin';
    if (canReviewConference(conference, user)) return 'advisor';
    return conference.memberEmails.includes(normalizeEmail(user.email)) ? "student" : null;
};

/** The invite code is the advisor's secret; students only ever see the link. */
const forRole = (conference: Conference, role: ConferenceRole): Conference =>
    role === "admin" ? conference : { ...conference, inviteCode: null };

const requireConference = (conferenceId: string, user: IUser) => {
    const conference = load().conferences.find((item) => item.id === conferenceId);
    if (!conference) {
        throw notFound("Conference not found.");
    }

    const role = roleIn(conference, user);
    if (!role) {
        throw forbidden("You are not in this conference.");
    }

    return { conference, role };
};

const requireAdmin = (conferenceId: string, user: IUser, message: string) => {
    const result = requireConference(conferenceId, user);
    if (!canCreateConference(user)) {
        throw forbidden(message);
    }
    return result.conference;
};

const canSeePaper = (paper: Paper, role: ConferenceRole, user: IUser) =>
    role !== "student" || paper.memberEmails.includes(normalizeEmail(user.email));

const requirePaper = (paperId: string, user: IUser) => {
    const paper = load().papers.find((item) => item.id === paperId);
    if (!paper) {
        throw notFound("Paper not found.");
    }

    const { conference, role } = requireConference(paper.conferenceId, user);
    if (!canSeePaper(paper, role, user)) {
        throw forbidden("This paper belongs to another group.");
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
    inviteCode: role === "admin" ? group.inviteCode : null,
});

/** A reviewer in a group would judge that group's paper. */
const requireNoReviewers = (conference: Conference, emails: string[]) => {
    const reviewing = conference.reviewers.map((reviewer) => reviewer.email).filter((email) => emails.includes(email));
    if (reviewing.length > 0) {
        throw Object.assign(
            new Error(`${reviewing.join(", ")} ${reviewing.length === 1 ? "reviews" : "review"} this conference and cannot be in a group.`),
            { code: "REVIEWER_IN_GROUP", status: 409 }
        );
    }
};

/** Nobody judges their own group's paper, whatever the assignment says. */
const requireNotAuthor = (paper: Paper, user: IUser) => {
    if (paper.memberEmails.includes(normalizeEmail(user.email))) {
        throw forbidden("You are in the group that wrote this paper, so you cannot review it. Ask an administrator to update the reviewers or the group.");
    }
};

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
        throw notFound("Group not found.");
    }

    const { conference, role } = requireConference(group.conferenceId, user);
    if (role === "student" && !group.memberEmails.includes(normalizeEmail(user.email))) {
        throw forbidden("You are not in this group.");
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
        throw notFound("The invite link is invalid or was replaced.");
    }
    return { conference, group };
};

const cleanGroupName = (conferenceId: string, name: string, exceptId?: string) => {
    const trimmed = name.trim();
    if (!trimmed) {
        throw new Error("The group name cannot be empty.");
    }
    if (groupsIn(conferenceId).some((group) => group.id !== exceptId && group.name.toLowerCase() === trimmed.toLowerCase())) {
        throw new Error(`A group named “${trimmed}” already exists.`);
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

const recomputeReview = (paper: Paper, conference: Conference) => {
    const version = latestVersion(paper);
    for (const review of paper.reviews) review.currentlyAssigned = conference.reviewers.some(
        reviewer => reviewer.email === review.reviewer.email);
    if (!version) { paper.status = 'draft'; paper.approvedVersionId = null; return; }
    const current = paper.reviews.filter(review => review.versionId === version.id && review.currentlyAssigned);
    const approved = conference.reviewers.length > 0 && conference.reviewers.every(reviewer =>
        current.some(review => review.reviewer.email === reviewer.email && review.decision === 'approved'));
    paper.approvedVersionId = approved ? version.id : null;
    paper.status = approved ? paper.externalSubmissions.some(item => item.versionId === version.id) ? 'completed' : 'approved'
        : current.some(review => review.decision === 'changes_requested') ? 'changes_requested' : 'submitted';
};

/** The deadline day counts in full: submissions close at 23:59:59 local time. */
const isPastDeadline = (deadline: string | null, now = Date.now()) =>
    Boolean(deadline) && now > new Date(`${deadline}T23:59:59`).getTime();

const cleanSettings = (input: ConferenceSettingsInput) => {
    const name = input.name.trim();
    if (!name) {
        throw new Error("The conference name cannot be empty.");
    }

    const maxPages = input.maxPages ? Math.floor(Number(input.maxPages)) : null;
    if (maxPages !== null && (!Number.isFinite(maxPages) || maxPages < 1)) {
        throw new Error("The page limit must be a positive whole number.");
    }

    return {
        name,
        description: input.description.trim(),
        website: input.website.trim(),
        deadline: input.deadline || null,
        maxPages,
        templateId: input.templateId,
        templateName: input.templateName.trim() || "Custom template",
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
            throw forbidden("Only an administrator can create a conference.");
        }

        const advisor = toPerson(user);
        const conference: Conference = {
            id: uid(),
            ...cleanSettings(input),
            inviteCode: inviteCode(),
            advisor,
            createdBy: advisor,
            reviewers: uniqueEmails(input.reviewerEmails ?? []).map(email => ({ email, accountId: null, name: '' })),
            memberEmails: uniqueEmails(input.memberEmails).filter((email) => email !== advisor.email),
            createdAt: new Date().toISOString(),
        };

        load().conferences.push(conference);
        notify(
            conference.memberEmails,
            `You were invited to ${conference.name}`,
            `${advisor.name} added you to the conference.`,
            `/conferences/${conference.id}`
        );
        persist();
        return conference;
    },

    updateConference(conferenceId: string, input: ConferenceSettingsInput, user: IUser): Conference {
        const conference = requireAdmin(conferenceId, user, "Only an administrator can change the settings.");
        Object.assign(conference, cleanSettings(input));
        persist();
        return conference;
    },

    setReviewers(conferenceId: string, emails: string[], user: IUser): Conference {
        const conference = requireAdmin(conferenceId, user, 'Only an administrator can assign lecturers.');
        const wanted = uniqueEmails(emails);
        if (!wanted.length) throw new Error('Assign at least one lecturer.');
        const grouped = wanted.flatMap((email) => {
            const group = groupOfMember(conferenceId, email);
            return group ? [`${email} is in ${group.name}`] : [];
        });
        if (grouped.length > 0) {
            throw Object.assign(new Error(`${grouped.join(', ')}. A group member cannot review this conference.`), { code: 'REVIEWER_IN_GROUP', status: 409 });
        }
        conference.reviewers = wanted.map(email => {
            const previous = conference.reviewers.find(reviewer => reviewer.email === email);
            const vote = load().papers.filter(paper => paper.conferenceId === conferenceId)
                .flatMap(paper => paper.reviews).find(review => review.reviewer.email === email);
            return previous ?? { email, accountId: vote?.reviewer.id ?? null, name: vote?.reviewer.name ?? '' };
        });
        for (const paper of load().papers.filter(item => item.conferenceId === conferenceId)) recomputeReview(paper, conference);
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
            .filter((group) => role !== "student" || group.memberEmails.includes(self))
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
        const conference = requireAdmin(conferenceId, user, "Only an administrator can manage members.");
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
            `You were invited to ${conference.name}`,
            `${conference.advisor.name} added you to the conference.`,
            `/conferences/${conference.id}`
        );
        persist();
        return conference;
    },

    /** Issues a new join link; the old one stops working. */
    regenerateInvite(conferenceId: string, user: IUser): Conference {
        const conference = requireAdmin(conferenceId, user, "Only an administrator can change the invite link.");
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
            alreadyMember: role === "advisor" || role === 'admin' || (role !== null && inGroup),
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
        if (role === "advisor" || role === 'admin') {
            return { conferenceId: conference.id };
        }

        const person = toPerson(user);
        if (group) requireNoReviewers(conference, [person.email]);
        const current = groupOfMember(conference.id, person.email);
        if (group && current && current.id !== group.id) {
            throw new Error(`You are already in ${current.name} in this conference. Ask an administrator to move you if needed.`);
        }

        if (!role) {
            conference.memberEmails.push(person.email);
            notify(
                [conference.advisor.email],
                `${person.name} joined ${conference.name}`,
                `${person.email} joined through the invite link${group ? ` of ${group.name}` : ''}.`,
                `/conferences/${conference.id}`
            );
        }
        if (group && !current) {
            notify(
                group.memberEmails,
                `${person.name} joined ${group.name}`,
                `${person.email} joined the group through its invite link.`,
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
        if (!canCreateConference(user)) throw forbidden('Only an administrator can create groups.');
        const { conference, role } = requireConference(conferenceId, user);
        const self = normalizeEmail(user.email);
        if (role === "student" && groupOfMember(conferenceId, self)) {
            throw new Error("You are already in a group in this conference.");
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
            notify([conference.advisor.email], `${toPerson(user).name} created ${group.name}`,
                `${self} created a group in ${conference.name}.`, `/conferences/${conferenceId}`);
        }
        persist();
        return groupForRole(group, role);
    },

    /** The advisor or any member renames the group. */
    renameGroup(groupId: string, name: string, user: IUser): ConferenceGroup {
        if (!canCreateConference(user)) throw forbidden('Only an administrator can rename groups.');
        const { group, role } = requireGroup(groupId, user);
        group.name = cleanGroupName(group.conferenceId, name, group.id);
        syncGroupPapers(group);
        persist();
        return groupForRole(group, role);
    },

    /** A group with papers is kept: withdraw them first, so no work disappears with it. */
    deleteGroup(groupId: string, user: IUser) {
        const { group } = requireGroup(groupId, user);
        if (!canCreateConference(user)) {
            throw forbidden("Only an administrator can delete groups.");
        }
        const paperCount = load().papers.filter((paper) => paper.groupId === groupId).length;
        if (paperCount > 0) {
            throw new Error(`${group.name} still has ${paperCount} ${paperCount === 1 ? 'paper' : 'papers'}. Remove them from the conference before deleting the group.`);
        }
        const state = load();
        state.groups = state.groups.filter((item) => item.id !== groupId);
        persist();
    },

    regenerateGroupInvite(groupId: string, user: IUser): ConferenceGroup {
        const { group, role } = requireGroup(groupId, user);
        if (!canCreateConference(user)) {
            throw forbidden("Only an administrator can change a group’s invite link.");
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
        if (!canCreateConference(user)) throw forbidden('Only an administrator can add group members.');
        const { conference, group, role } = requireGroup(groupId, user);
        const wanted = uniqueEmails(emails).filter((email) => !group.memberEmails.includes(email));
        if (wanted.includes(conference.advisor.email)) {
            throw new Error("Lecturers do not belong to groups.");
        }
        requireNoReviewers(conference, wanted);
        const taken = wanted
            .map((email) => ({ email, other: groupOfMember(conference.id, email) }))
            .filter(({ other }) => other !== null);
        if (taken.length > 0) {
            throw new Error(taken.map(({ email, other }) => `${email} is already in ${other?.name}`).join(", ") + ".");
        }

        const newcomers = wanted.filter((email) => !conference.memberEmails.includes(email));
        conference.memberEmails.push(...newcomers);
        if (newcomers.length > 0 && role === "student") {
            notify(
                [conference.advisor.email],
                `${group.name} added ${newcomers.length} ${newcomers.length === 1 ? 'person' : 'people'} to ${conference.name}`,
                `${toPerson(user).name} added ${newcomers.join(", ")}.`,
                `/conferences/${conference.id}`
            );
        }

        group.memberEmails.push(...wanted);
        syncGroupPapers(group);
        notify(
            wanted,
            `You were added to ${group.name}`,
            `${toPerson(user).name} added you to ${group.name} in ${conference.name}.`,
            `/conferences/${conference.id}`
        );
        persist();
        return groupForRole(group, role);
    },

    /** The advisor takes anyone out; a student can only leave. */
    removeGroupMember(groupId: string, email: string, user: IUser): ConferenceGroup {
        const { conference, group, role } = requireGroup(groupId, user);
        const target = normalizeEmail(email);
        if (!canCreateConference(user) && target !== normalizeEmail(user.email)) {
            throw forbidden("Only an administrator can remove other members from a group.");
        }

        group.memberEmails = group.memberEmails.filter((item) => item !== target);
        syncGroupPapers(group);
        if (role === "advisor") {
            notify([target], `You were moved out of ${group.name}`, `${conference.advisor.name} updated the groups in ${conference.name}.`, `/conferences/${conference.id}`);
        }
        persist();
        return groupForRole(group, role);
    },

    /** The advisor nudges a group, e.g. one that has not submitted yet. */
    remindGroup(groupId: string, note: string, user: IUser) {
        const { conference, group } = requireGroup(groupId, user);
        if (!canCreateConference(user)) {
            throw forbidden("Only an administrator can send reminders.");
        }

        const deadline = conference.deadline ? ` Deadline: ${conference.deadline}.` : "";
        notify(
            group.memberEmails,
            `Reminder: ${group.name}`,
            `${note.trim() || `${conference.advisor.name} reminds the group to finish and submit the paper.`}${deadline}`,
            `/conferences/${conference.id}`
        );
        persist();
        return { notified: group.memberEmails.length };
    },

    deleteConference(conferenceId: string, user: IUser) {
        requireAdmin(conferenceId, user, "Only an administrator can delete a conference.");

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
            throw forbidden("Only students in a group can add papers.");
        }
        const group = groupOfMember(conferenceId, user.email);
        if (!group) {
            throw new Error("You are not in a group yet. Open a group invite link or ask an administrator to add you.");
        }
        if (!input.projectId) {
            throw new Error("Choose the project that holds the paper.");
        }
        if (state.papers.some((paper) => paper.conferenceId === conferenceId && paper.groupId === group.id)) {
            throw new Error("Each group can have only one paper in a conference. Open the existing paper to edit it or submit a new version.");
        }
        if (state.papers.some((paper) => paper.projectId === input.projectId)) {
            throw new Error("This project is already attached to another paper.");
        }

        const now = new Date().toISOString();
        const paper: Paper = {
            id: uid(),
            conferenceId,
            groupId: group.id,
            projectId: input.projectId,
            title: input.title.trim() || "Untitled paper",
            groupName: group.name,
            memberEmails: [...group.memberEmails],
            status: "draft",
            versions: [],
            comments: [],
            history: [],
            approvedVersionId: null,
            reviews: [],
            externalSubmissions: [],
            createdAt: now,
            updatedAt: now,
        };
        pushEvent(paper, "created", user);

        state.papers.push(paper);
        notify(
            group.memberEmails.filter((email) => email !== normalizeEmail(user.email)),
            `New paper in ${group.name}`,
            `${toPerson(user).name} added “${paper.title}” to ${conference.name}.`,
            `/conferences/${conference.id}`
        );
        persist();
        return paper;
    },

    /** The group renames its paper; members are managed on the group. */
    updatePaper(paperId: string, input: UpdatePaperInput, user: IUser): Paper {
        const { paper, role } = requirePaper(paperId, user);
        if (role !== "student") {
            throw forbidden("Only the authoring group can edit the paper.");
        }

        const title = input.title.trim();
        if (!title) {
            throw new Error("The paper title cannot be empty.");
        }
        paper.title = title;
        paper.updatedAt = new Date().toISOString();
        persist();
        return paper;
    },

    /**
     * Takes a paper out of the conference; its LaTeX project is untouched. The
     * group may do this until it submits a PDF, an administrator at any time.
     */
    removePaper(paperId: string, user: IUser) {
        const { conference, paper, role } = requirePaper(paperId, user);
        if (role !== 'student' && !canCreateConference(user)) throw forbidden('Only an administrator can remove a group’s paper.');
        if (role === "student" && paper.versions.length > 0) {
            throw forbidden("The paper was submitted; only an administrator can remove it.");
        }

        const state = load();
        state.papers = state.papers.filter((item) => item.id !== paperId);
        const recipients = role === "admin" ? paper.memberEmails : conference.reviewers.map(reviewer => reviewer.email);
        notify(
            recipients,
            `The paper “${paper.title}” was removed`,
            `${toPerson(user).name} removed the paper from ${conference.name}.`,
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

    /** A project whose paper was submitted is kept until an administrator removes the paper. */
    assertProjectDeletable(projectId: string) {
        if (load().papers.some((paper) => paper.projectId === projectId && paper.versions.length > 0)) {
            throw Object.assign(
                new Error("This project holds a paper submitted to a conference. Ask an administrator to remove the paper first."),
                { code: "PROJECT_HAS_SUBMITTED_PAPER", status: 409 }
            );
        }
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
        if (!paper || !conference || !role || !canSeePaper(paper, role, user)) {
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
            throw forbidden("Only the authoring group can submit the paper.");
        }
        if (isPastDeadline(conference.deadline, now)) {
            throw new Error(`The deadline (${conference.deadline}) has passed. Contact an administrator for an extension.`);
        }
        if (conference.maxPages && file.pageCount && file.pageCount > conference.maxPages) {
            throw new Error(`The paper is ${file.pageCount} pages long, over the ${conference.maxPages}-page limit.`);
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
            conference.reviewers.map(reviewer => reviewer.email),
            `${paper.groupName} submitted v${version.number}: ${paper.title}`,
            version.note || "A new paper is waiting for your review.",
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
        const { conference, paper, role } = requirePaper(paperId, user);
        if (role !== 'student' && !canReviewConference(conference, user)) throw forbidden('You are not assigned to review this conference.');
        if (!input.parentId && !canReviewConference(conference, user)) throw forbidden('Only assigned lecturers can create comments. Students can reply to comments.');
        const text = input.text.trim();
        if (!text && images.length === 0) {
            throw new Error("Write a comment or attach an image.");
        }
        if (images.length > MAX_COMMENT_IMAGES) {
            throw new Error(`A comment can have at most ${MAX_COMMENT_IMAGES} images.`);
        }
        if (images.some((image) => !COMMENT_IMAGE_TYPES.includes(image.mimeType))) {
            throw new Error("Only PNG, JPEG, GIF or WebP images can be attached.");
        }
        if (images.some((image) => image.size > MAX_COMMENT_IMAGE_BYTES)) {
            throw new Error(`Each image can be at most ${MAX_COMMENT_IMAGE_BYTES / 1024 / 1024} MB.`);
        }
        if (!paper.versions.some((version) => version.id === input.versionId)) {
            throw notFound("Version not found.");
        }

        const parent = input.parentId ? paper.comments.find(comment => comment.id === input.parentId && comment.versionId === input.versionId) : null;
        if (input.parentId && !parent) throw notFound('The parent comment is not on this version.');
        const general = parent ? parent.page === null : input.scope === 'paper';
        if (general && input.selection != null) throw new Error('General feedback cannot quote a PDF passage.');

        const clamp = (value: number | null | undefined) => Math.min(1, Math.max(0, Number(value) || 0));
        const comment: PaperComment = {
            id: uid(),
            versionId: input.versionId,
            page: parent ? parent.page : general ? null : Math.max(1, Math.floor(Number(input.page) || 1)),
            x: parent ? parent.x : general ? null : clamp(input.x),
            y: parent ? parent.y : general ? null : clamp(input.y),
            text,
            attachments: images.map((image) => ({ id: uid(), ...image })),
            selection: parent || general ? null : input.selection ?? null,
            author: toPerson(user),
            authorRole: role === 'student' ? 'student' : 'advisor',
            createdAt: new Date().toISOString(),
            resolved: false,
            parentId: input.parentId ?? null,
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
            throw notFound("Comment not found.");
        }

        comment.resolved = resolved;
        persist();
        return comment;
    },

    deleteComment(paperId: string, commentId: string, user: IUser) {
        const { paper } = requirePaper(paperId, user);
        const comment = paper.comments.find((item) => item.id === commentId);
        if (!comment) {
            throw notFound("Comment not found.");
        }
        if (comment.author.id !== user.id) {
            throw forbidden("Only the author can delete a comment.");
        }
        if (paper.comments.some((item) => item.parentId === commentId)) {
            throw Object.assign(new Error("A comment with replies cannot be deleted."), {
                code: "COMMENT_HAS_REPLIES",
                status: 409,
            });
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
            throw notFound("Image not found.");
        }
        return attachment;
    },

    review(paperId: string, decision: ReviewDecision, note: string, user: IUser, versionId: string): Paper {
        const { conference, paper } = requirePaper(paperId, user);
        if (!canReviewConference(conference, user)) {
            throw forbidden("Only an assigned lecturer can review the paper.");
        }
        requireNotAuthor(paper, user);

        const version = latestVersion(paper);
        if (!version || version.id !== versionId) {
            throw Object.assign(new Error('A newer PDF exists. Open the current version to review it.'), { code: 'PAPER_VERSION_STALE', status: 409 });
        }

        const reviewer = conference.reviewers.find(item => item.email === normalizeEmail(user.email))!;
        reviewer.accountId = user.id;
        reviewer.name = toPerson(user).name;
        paper.reviews = paper.reviews.filter(review => !(review.versionId === versionId && review.reviewer.email === reviewer.email));
        paper.reviews.push({ versionId, reviewer: toPerson(user), decision, note: note.trim(), decidedAt: new Date().toISOString(), currentlyAssigned: true });
        recomputeReview(paper, conference);
        pushEvent(paper, decision, user, note.trim(), version.number);

        const discussion = paper.comments.filter((comment) => comment.versionId === version.id);
        notify(
            paper.memberEmails,
            decision === "approved"
                ? `${conference.name}: v${version.number} approved`
                : `${conference.name}: changes requested on v${version.number}`,
            note.trim() || (discussion.length ? `${discussion.length} ${discussion.length === 1 ? 'thread' : 'threads'} on this PDF.` : paper.title),
            paperHref(paper)
        );
        persist();
        return paper;
    },

    /** Manual confirmation after external submission, never a download side effect. */
    completePaper(paperId: string, user: IUser, versionId: string): Paper {
        const { conference, paper } = requirePaper(paperId, user);
        if (!canReviewConference(conference, user)) {
            throw forbidden("Only an assigned lecturer can mark the paper as submitted.");
        }
        requireNotAuthor(paper, user);
        if (paper.status === "completed" && paper.approvedVersionId === versionId) {
            return paper;
        }
        if (paper.status !== "approved" || paper.approvedVersionId !== versionId || latestVersion(paper)?.id !== versionId) {
            throw new Error("The paper is not approved yet.");
        }

        const version = paper.versions.find((item) => item.id === paper.approvedVersionId);
        paper.externalSubmissions.push({ versionId, confirmedAt: new Date().toISOString(), confirmedBy: toPerson(user) });
        paper.status = "completed";
        pushEvent(paper, "completed", user, "", version?.number ?? null);
        notify(
            paper.memberEmails,
            `${conference.name}: paper submitted`,
            `A lecturer confirmed the FINAL PDF v${version?.number ?? "?"} was submitted to the conference.`,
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
