import { buildMockPdf, renderLatexToPdfLines } from "./pdf";
import { DEFAULT_MOCK_USER } from "./identity";
import type { IUser } from "@/types/base.type";

/**
 * In-memory database backing mock mode, mirroring the Mongo shapes used by
 * project-service. It persists to localStorage so edits survive a reload;
 * blob-backed fields (pdfUrl) are dropped on load because object URLs die
 * with the page.
 */

export type MockNodeType = "project" | "folder" | "file" | "asset";

export interface MockNode {
    id: string;
    projectId: string;
    parentId: string;
    name: string;
    type: MockNodeType;
    content: string;
    pdfUrl: string;
    lastError: string;
    mimeType?: string;
    /** data: URL for assets, so images survive a reload. */
    assetDataUrl?: string;
}

export interface MockProject {
    id: string;
    title: string;
    lastModified: string;
    pdfUrl: string;
    rootNodeId: string;
    createdAt: string;
    updatedAt: string;
    /** Client-side only: which file `Compile` builds. Not in the BE contract yet. */
    mainNodeId?: string;
    status?: "active" | "archived" | "trashed";
    access?: "owner" | "shared";
    ownerName?: string;
    ownerId?: string;
    ownerEmail?: string;
}

type MockProjectRole = "owner" | "editor" | "viewer";

interface MockMember {
    id: string;
    projectId: string;
    userId: string;
    name: string;
    email: string;
    role: Exclude<MockProjectRole, "owner">;
    joinedAt: string;
}

interface MockInvitation {
    id: string;
    projectId: string;
    email: string;
    role: Exclude<MockProjectRole, "owner">;
    status: "pending" | "accepted" | "declined" | "expired" | "revoked";
    invitedByName: string;
    token: string;
    createdAt: string;
    expiresAt: string;
}

interface MockDb {
    projects: MockProject[];
    nodes: MockNode[];
    members: MockMember[];
    invitations: MockInvitation[];
}

const STORAGE_KEY = "kltn-mock-db-v2";

const fullName = (user: Pick<IUser, "first_name" | "last_name">) =>
    [user.first_name, user.last_name].filter(Boolean).join(" ") || "Mock user";

const oid = () => {
    const hex = "0123456789abcdef";
    let out = "";
    for (let i = 0; i < 24; i += 1) {
        out += hex[Math.floor(Math.random() * 16)];
    }
    return out;
};

const SAMPLE_MAIN_TEX = `\\documentclass[12pt,a4paper]{article}
\\usepackage[utf8]{inputenc}
\\usepackage{graphicx}
\\usepackage{amsmath}

\\title{Bien dich LaTeX tren nen Web}
\\author{Pham Phuc}
\\date{\\today}

\\begin{document}
\\maketitle

\\section{Gioi thieu}
He thong cho phep soan thao va bien dich tai lieu LaTeX truc tiep tren trinh duyet
ma khong can cai dat bo cong cu TeX Live tren may ca nhan.

Toan bo qua trinh bien dich duoc thuc hien phia may chu, ket qua tra ve duoi dang PDF.

\\section{Kien truc he thong}
He thong duoc chia thanh cac dich vu doc lap giao tiep qua gRPC.

\\subsection{Gateway}
Gateway dong vai tro diem vao duy nhat, chiu trach nhiem xac thuc va dinh tuyen.

\\subsection{Compile Service}
Dich vu bien dich duoc viet bang Go, lay job tu hang doi Redis va tra ket qua ve.

\\section{Ket luan}
Giai phap giup rut ngan dang ke thoi gian chuan bi moi truong lam viec.

\\end{document}
`;

const SAMPLE_INTRO_TEX = `\\section{Dat van de}
Viec cai dat mot bo cong cu LaTeX day du tren may ca nhan thuong ton nhieu dung luong
va gay kho khan cho nguoi moi bat dau.

\\subsection{Muc tieu}
Xay dung mot trinh soan thao chay tren trinh duyet, ho tro bien dich va xem truoc PDF.
`;

const SAMPLE_BIB = `@article{knuth1984,
  author  = {Donald E. Knuth},
  title   = {The {\\TeX}book},
  year    = {1984},
  publisher = {Addison-Wesley}
}
`;

const buildSeed = (): MockDb => {
    const projectAId = oid();
    const projectBId = oid();
    const rootA = oid();
    const rootB = oid();
    const mainA = oid();
    const sectionsFolder = oid();
    const imagesFolder = oid();

    const now = Date.now();
    const iso = (offsetMs: number) => new Date(now - offsetMs).toISOString();

    const nodes: MockNode[] = [
        blankNode({ id: rootA, projectId: projectAId, name: "Luan van tot nghiep", type: "project", parentId: "" }),
        blankNode({ id: mainA, projectId: projectAId, name: "main.tex", type: "file", parentId: rootA, content: SAMPLE_MAIN_TEX }),
        blankNode({ id: sectionsFolder, projectId: projectAId, name: "sections", type: "folder", parentId: rootA }),
        blankNode({ id: oid(), projectId: projectAId, name: "intro.tex", type: "file", parentId: sectionsFolder, content: SAMPLE_INTRO_TEX }),
        blankNode({ id: imagesFolder, projectId: projectAId, name: "images", type: "folder", parentId: rootA }),
        blankNode({ id: oid(), projectId: projectAId, name: "refs.bib", type: "file", parentId: rootA, content: SAMPLE_BIB }),

        blankNode({ id: rootB, projectId: projectBId, name: "Bai bao hoi nghi", type: "project", parentId: "" }),
        blankNode({
            id: oid(),
            projectId: projectBId,
            name: "main.tex",
            type: "file",
            parentId: rootB,
            content: "\\documentclass{article}\n\\begin{document}\nBan nhap bai bao.\n\\end{document}\n",
        }),
    ];

    return {
        projects: [
            {
                id: projectAId,
                title: "Graduation thesis",
                lastModified: iso(18 * 60 * 1000),
                pdfUrl: "",
                rootNodeId: rootA,
                createdAt: iso(9 * 24 * 3600 * 1000),
                updatedAt: iso(18 * 60 * 1000),
                mainNodeId: mainA,
                ownerId: DEFAULT_MOCK_USER.id,
                ownerEmail: DEFAULT_MOCK_USER.email,
                ownerName: fullName(DEFAULT_MOCK_USER),
            },
            {
                id: projectBId,
                title: "Conference paper",
                lastModified: iso(3 * 24 * 3600 * 1000),
                pdfUrl: "",
                rootNodeId: rootB,
                createdAt: iso(20 * 24 * 3600 * 1000),
                updatedAt: iso(3 * 24 * 3600 * 1000),
                ownerId: DEFAULT_MOCK_USER.id,
                ownerEmail: DEFAULT_MOCK_USER.email,
                ownerName: fullName(DEFAULT_MOCK_USER),
            },
        ],
        nodes,
        members: [],
        invitations: [],
    };
};

function blankNode(partial: Partial<MockNode> & Pick<MockNode, "id" | "projectId" | "name" | "type" | "parentId">): MockNode {
    return {
        content: "",
        pdfUrl: "",
        lastError: "",
        ...partial,
    };
}

let db: MockDb | null = null;

const load = (): MockDb => {
    if (db) {
        return db;
    }

    if (typeof window === "undefined") {
        db = buildSeed();
        return db;
    }

    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw) as MockDb;
            parsed.members ??= [];
            parsed.invitations ??= [];
            // Object URLs from a previous session are dead.
            parsed.projects.forEach((project) => {
                project.pdfUrl = "";
                project.ownerId ??= DEFAULT_MOCK_USER.id;
                project.ownerEmail ??= DEFAULT_MOCK_USER.email;
                project.ownerName ??= fullName(DEFAULT_MOCK_USER);
            });
            parsed.nodes.forEach((node) => { node.pdfUrl = ""; });
            db = parsed;
            return db;
        }
    } catch {
        // Corrupted payload: fall through and reseed.
    }

    db = buildSeed();
    persist();
    return db;
};

const persist = () => {
    if (typeof window === "undefined" || !db) {
        return;
    }

    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
        // Quota exceeded (large assets) — mock keeps working in memory.
    }
};

const touchProject = (projectId: string) => {
    const project = load().projects.find((item) => item.id === projectId);
    if (project) {
        const stamp = new Date().toISOString();
        project.lastModified = stamp;
        project.updatedAt = stamp;
    }
};

const descendantsOf = (nodeId: string): string[] => {
    const all = load().nodes;
    const collected: string[] = [];
    let frontier = [nodeId];

    while (frontier.length > 0) {
        collected.push(...frontier);
        frontier = all.filter((node) => frontier.includes(node.parentId)).map((node) => node.id);
    }

    return collected;
};

const requireOwnedProject = (projectId: string, user: IUser) => {
    const project = load().projects.find((item) => item.id === projectId);
    if (!project) {
        throw new Error("Project not found");
    }
    if (project.ownerId !== user.id) {
        throw new Error("Only the project owner can manage sharing");
    }
    return project;
};

const refreshInvitationStatus = (invitation: MockInvitation) => {
    if (invitation.status === "pending" && new Date(invitation.expiresAt).getTime() <= Date.now()) {
        invitation.status = "expired";
    }
    return invitation;
};

const invitationDto = (invitation: MockInvitation) => ({
    id: invitation.id,
    email: invitation.email,
    role: invitation.role,
    status: refreshInvitationStatus(invitation).status,
    invitedByName: invitation.invitedByName,
    createdAt: invitation.createdAt,
    expiresAt: invitation.expiresAt,
    inviteUrl: `/invitations/${invitation.token}`,
});

export const mockStore = {
    /** Explicitly confirm persistence for multi-step imports instead of silently keeping only memory state. */
    flush() {
        if (typeof window === "undefined") return;
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(load()));
        } catch {
            throw new Error("Not enough storage space in the browser. Import a smaller ZIP project or free up space, then try again.");
        }
    },

    reset() {
        db = buildSeed();
        persist();
    },

    listProjects(user: IUser = DEFAULT_MOCK_USER) {
        const state = load();
        return state.projects
            .flatMap((project) => {
                const isOwner = project.ownerId === user.id;
                const membership = state.members.find(
                    (member) => member.projectId === project.id && member.userId === user.id
                );

                if (!isOwner && !membership) {
                    return [];
                }

                return [{
                    id: project.id,
                    title: project.title,
                    lastModified: project.lastModified,
                    pdfUrl: project.pdfUrl,
                    status: project.status ?? "active",
                    access: isOwner ? "owner" as const : "shared" as const,
                    ownerName: isOwner ? undefined : project.ownerName,
                    role: isOwner ? "owner" as const : membership?.role,
                }];
            })
            .sort((a, b) => b.lastModified.localeCompare(a.lastModified));
    },

    getProject(projectId: string, user: IUser = DEFAULT_MOCK_USER) {
        const state = load();
        const project = state.projects.find((item) => item.id === projectId);
        if (!project) {
            return null;
        }

        const membership = state.members.find(
            (member) => member.projectId === projectId && member.userId === user.id
        );
        const currentUserRole = project.ownerId === user.id ? "owner" : membership?.role;
        return currentUserRole ? { ...project, currentUserRole } : null;
    },

    createProject(name: string, user: IUser = DEFAULT_MOCK_USER) {
        const state = load();
        const projectId = oid();
        const rootNodeId = oid();
        const mainNodeId = oid();
        const stamp = new Date().toISOString();

        state.nodes.push(
            blankNode({ id: rootNodeId, projectId, name, type: "project", parentId: "" }),
            blankNode({
                id: mainNodeId,
                projectId,
                name: "main.tex",
                type: "file",
                parentId: rootNodeId,
                content: `\\documentclass{article}\n\n\\title{${name}}\n\n\\begin{document}\n\\maketitle\n\n\\section{Introduction}\nBat dau viet o day.\n\n\\end{document}\n`,
            })
        );

        state.projects.push({
            id: projectId,
            title: name,
            lastModified: stamp,
            pdfUrl: "",
            rootNodeId,
            createdAt: stamp,
            updatedAt: stamp,
            mainNodeId,
            ownerId: user.id,
            ownerEmail: user.email,
            ownerName: fullName(user),
        });

        persist();
        return { projectId };
    },

    renameProject(projectId: string, title: string) {
        const state = load();
        const project = state.projects.find((item) => item.id === projectId);
        if (!project) {
            throw new Error("Project not found");
        }

        project.title = title;
        const root = state.nodes.find((node) => node.id === project.rootNodeId);
        if (root) {
            root.name = title;
        }

        touchProject(projectId);
        persist();
        return {};
    },

    cloneProject(projectId: string, user: IUser = DEFAULT_MOCK_USER) {
        const state = load();
        const source = state.projects.find((item) => item.id === projectId);
        if (!source) {
            throw new Error("Project not found");
        }

        const newProjectId = oid();
        const stamp = new Date().toISOString();
        const idMap = new Map<string, string>();

        const sourceNodes = state.nodes.filter((node) => node.projectId === projectId);
        sourceNodes.forEach((node) => idMap.set(node.id, oid()));

        sourceNodes.forEach((node) => {
            state.nodes.push({
                ...node,
                id: idMap.get(node.id) as string,
                projectId: newProjectId,
                parentId: node.parentId ? (idMap.get(node.parentId) ?? "") : "",
                pdfUrl: "",
                lastError: "",
            });
        });

        state.projects.push({
            id: newProjectId,
            title: `${source.title} (copy)`,
            lastModified: stamp,
            pdfUrl: "",
            rootNodeId: idMap.get(source.rootNodeId) as string,
            createdAt: stamp,
            updatedAt: stamp,
            mainNodeId: source.mainNodeId ? idMap.get(source.mainNodeId) : undefined,
            ownerId: user.id,
            ownerEmail: user.email,
            ownerName: fullName(user),
        });

        persist();
        return { projectId: newProjectId };
    },

    deleteProject(projectId: string) {
        const state = load();
        state.projects = state.projects.filter((project) => project.id !== projectId);
        state.nodes = state.nodes.filter((node) => node.projectId !== projectId);
        state.members = state.members.filter((member) => member.projectId !== projectId);
        state.invitations = state.invitations.filter((invitation) => invitation.projectId !== projectId);
        persist();
        return {};
    },

    setMainNode(projectId: string, nodeId: string) {
        const project = load().projects.find((item) => item.id === projectId);
        if (!project) {
            throw new Error("Project not found");
        }

        project.mainNodeId = nodeId;
        persist();
        return {};
    },

    setProjectStatus(projectId: string, status: "active" | "archived" | "trashed") {
        const project = load().projects.find((item) => item.id === projectId);
        if (!project) {
            throw new Error("Project not found");
        }

        project.status = status;
        touchProject(projectId);
        persist();
        return {};
    },

    getProjectMembers(projectId: string, user: IUser = DEFAULT_MOCK_USER) {
        const project = load().projects.find((item) => item.id === projectId);
        if (!project) {
            throw new Error("Project not found");
        }

        const state = load();
        const membership = state.members.find(
            (member) => member.projectId === projectId && member.userId === user.id
        );
        const currentUserRole: MockProjectRole | undefined =
            project.ownerId === user.id ? "owner" : membership?.role;
        if (!currentUserRole) {
            throw new Error("You do not have access to this project");
        }

        return {
            currentUserRole,
            members: [
                {
                    id: `owner-${project.id}`,
                    userId: project.ownerId || DEFAULT_MOCK_USER.id,
                    name: project.ownerName || fullName(DEFAULT_MOCK_USER),
                    email: project.ownerEmail || DEFAULT_MOCK_USER.email,
                    role: "owner" as const,
                    joinedAt: project.createdAt,
                },
                ...state.members
                    .filter((member) => member.projectId === projectId)
                    .map(({ id, userId, name, email, role, joinedAt }) => ({
                        id,
                        userId,
                        name,
                        email,
                        role,
                        joinedAt,
                    })),
            ],
        };
    },

    getProjectInvitations(projectId: string, user: IUser = DEFAULT_MOCK_USER) {
        requireOwnedProject(projectId, user);
        return {
            invitations: load().invitations
                .filter((invitation) => invitation.projectId === projectId)
                .map(invitationDto)
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        };
    },

    createInvitation(
        projectId: string,
        rawEmail: string,
        role: Exclude<MockProjectRole, "owner">,
        user: IUser = DEFAULT_MOCK_USER
    ) {
        const state = load();
        const project = requireOwnedProject(projectId, user);
        const email = rawEmail.trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email)) {
            throw new Error("Invalid email address");
        }
        if (email === (project.ownerEmail || "").toLowerCase()) {
            throw new Error("You already own this project");
        }
        if (role !== "editor" && role !== "viewer") {
            throw new Error("Invalid role");
        }
        if (state.members.some((member) => member.projectId === projectId && member.email === email)) {
            throw new Error("This person is already in the project");
        }
        if (state.invitations.some((invitation) =>
            invitation.projectId === projectId &&
            invitation.email === email &&
            refreshInvitationStatus(invitation).status === "pending"
        )) {
            throw new Error("There is already a pending invitation for this email");
        }

        const createdAt = new Date().toISOString();
        const invitation: MockInvitation = {
            id: oid(),
            projectId,
            email,
            role,
            status: "pending",
            invitedByName: fullName(user),
            token: `${oid()}${oid()}`,
            createdAt,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        };
        state.invitations.push(invitation);
        persist();
        return invitationDto(invitation);
    },

    revokeInvitation(projectId: string, invitationId: string, user: IUser = DEFAULT_MOCK_USER) {
        requireOwnedProject(projectId, user);
        const invitation = load().invitations.find(
            (item) => item.id === invitationId && item.projectId === projectId
        );
        if (!invitation) {
            throw new Error("Invitation not found");
        }
        invitation.status = "revoked";
        persist();
        return {};
    },

    updateMemberRole(
        projectId: string,
        memberId: string,
        role: Exclude<MockProjectRole, "owner">,
        user: IUser = DEFAULT_MOCK_USER
    ) {
        requireOwnedProject(projectId, user);
        const member = load().members.find(
            (item) => item.id === memberId && item.projectId === projectId
        );
        if (!member) {
            throw new Error("Member not found");
        }
        member.role = role;
        persist();
        return {};
    },

    removeMember(projectId: string, memberId: string, user: IUser = DEFAULT_MOCK_USER) {
        const state = load();
        requireOwnedProject(projectId, user);
        const before = state.members.length;
        state.members = state.members.filter(
            (member) => !(member.id === memberId && member.projectId === projectId)
        );
        if (state.members.length === before) {
            throw new Error("Member not found");
        }
        persist();
        return {};
    },

    getInvitation(token: string) {
        const invitation = load().invitations.find((item) => item.token === token);
        if (!invitation) {
            throw new Error("Invitation not found");
        }
        const project = load().projects.find((item) => item.id === invitation.projectId);
        if (!project) {
            throw new Error("Project not found");
        }
        refreshInvitationStatus(invitation);
        persist();
        return {
            projectId: project.id,
            projectTitle: project.title,
            inviterName: invitation.invitedByName,
            email: invitation.email,
            role: invitation.role,
            status: invitation.status,
            expiresAt: invitation.expiresAt,
        };
    },

    respondToInvitation(
        token: string,
        action: "accepted" | "declined",
        user: IUser = DEFAULT_MOCK_USER
    ) {
        const state = load();
        const invitation = state.invitations.find((item) => item.token === token);
        if (!invitation) {
            throw new Error("Invitation not found");
        }
        refreshInvitationStatus(invitation);
        if (invitation.status !== "pending") {
            throw new Error(`Invitation is ${invitation.status}`);
        }
        if (invitation.email !== user.email.trim().toLowerCase()) {
            throw new Error(`This invitation is for ${invitation.email}. Sign in with that account.`);
        }

        invitation.status = action;
        if (action === "accepted") {
            state.members.push({
                id: oid(),
                projectId: invitation.projectId,
                userId: user.id,
                name: fullName(user),
                email: user.email,
                role: invitation.role,
                joinedAt: new Date().toISOString(),
            });
        }
        persist();
        return { projectId: invitation.projectId, status: action };
    },

    getTree(projectId: string) {
        return {
            nodes: load()
                .nodes.filter((node) => node.projectId === projectId)
                .map(({ id, name, type, parentId }) => ({ id, name, type, parentId })),
        };
    },

    createNode(projectId: string, name: string, type: string, parentId?: string) {
        const state = load();
        const normalised = type.toLowerCase() === "folder" ? "folder" : "file";

        const node = blankNode({
            id: oid(),
            projectId,
            name,
            type: normalised,
            parentId: parentId || "",
        });

        state.nodes.push(node);
        touchProject(projectId);
        persist();
        return { nodeId: node.id };
    },

    renameNode(nodeId: string, newName: string) {
        const node = load().nodes.find((item) => item.id === nodeId);
        if (!node) {
            throw new Error("Node not found");
        }

        node.name = newName;
        touchProject(node.projectId);
        persist();
        return {};
    },

    deleteNode(nodeId: string) {
        const state = load();
        const node = state.nodes.find((item) => item.id === nodeId);
        if (!node) {
            throw new Error("Node not found");
        }

        // A project root behaves like "delete the whole project".
        if (node.type === "project") {
            return mockStore.deleteProject(node.projectId);
        }

        const doomed = new Set(descendantsOf(nodeId));
        state.nodes = state.nodes.filter((item) => !doomed.has(item.id));
        touchProject(node.projectId);
        persist();
        return {};
    },

    getFileContent(nodeId: string) {
        const node = load().nodes.find((item) => item.id === nodeId);
        if (!node) {
            throw new Error("File not found");
        }

        return {
            nodeId: node.id,
            fileName: node.name,
            content: node.content,
            pdfUrl: node.pdfUrl,
            lastError: node.lastError,
        };
    },

    updateFileContent(nodeId: string, content: string) {
        const node = load().nodes.find((item) => item.id === nodeId);
        if (!node) {
            throw new Error("File not found");
        }

        node.content = content;
        touchProject(node.projectId);
        persist();
        return {};
    },

    uploadAsset(projectId: string, fileName: string, mimeType: string, dataUrl: string, parentId?: string) {
        const state = load();
        const parent = parentId
            ? state.nodes.find((node) => node.id === parentId)
            : undefined;

        const node = blankNode({
            id: oid(),
            projectId,
            name: fileName,
            type: "asset",
            parentId: parentId || "",
        });
        node.mimeType = mimeType;
        node.assetDataUrl = dataUrl;

        state.nodes.push(node);
        touchProject(projectId);
        persist();

        return {
            nodeId: node.id,
            name: fileName,
            path: parent ? `${parent.name}/${fileName}` : fileName,
        };
    },

    /** The project's folders, files and assets as a ZIP, laid out as in the editor. */
    async exportZip(projectId: string) {
        const { strToU8, zipSync } = await import("fflate");
        const nodes = load().nodes.filter((node) => node.projectId === projectId);
        const byId = new Map(nodes.map((node) => [node.id, node]));
        const pathOf = (node: MockNode): string => {
            const parent = byId.get(node.parentId);
            return parent && parent.type !== "project" ? `${pathOf(parent)}/${node.name}` : node.name;
        };
        const entries: Record<string, Uint8Array | Record<string, never>> = {};
        for (const node of nodes) {
            if (node.type === "folder") entries[pathOf(node)] = {};
            if (node.type === "file") entries[pathOf(node)] = strToU8(node.content);
            if (node.type === "asset" && node.assetDataUrl) {
                entries[pathOf(node)] = Uint8Array.from(atob(node.assetDataUrl.split(",")[1] ?? ""), (char) => char.charCodeAt(0));
            }
        }
        return new Blob([zipSync(entries).slice()], { type: "application/zip" });
    },

    getAsset(nodeId: string) {
        const node = load().nodes.find((item) => item.id === nodeId);
        if (!node?.assetDataUrl) {
            throw new Error("Asset not found");
        }

        return { dataUrl: node.assetDataUrl, mimeType: node.mimeType || "application/octet-stream" };
    },

    /**
     * Simulates a compile. The document fails deliberately when it contains an
     * unknown control sequence or is missing \end{document}, so the error-log
     * UI can be exercised without a backend.
     */
    compile(projectId: string) {
        const state = load();
        const project = state.projects.find((item) => item.id === projectId);
        if (!project) {
            throw new Error("Project not found");
        }

        const projectNodes = state.nodes.filter((node) => node.projectId === projectId);
        const mainNode =
            projectNodes.find((node) => node.id === project.mainNodeId) ||
            projectNodes.find((node) => node.type === "file" && node.name === "main.tex") ||
            projectNodes.find((node) => node.type === "file");

        if (!mainNode) {
            throw new Error("No compilable file in project");
        }

        const source = mainNode.content;
        const failure = detectLatexFailure(source, mainNode.name);

        if (failure) {
            mainNode.lastError = failure;
            mainNode.pdfUrl = "";
            project.pdfUrl = "";
        } else {
            const blobUrl = URL.createObjectURL(buildMockPdf(renderLatexToPdfLines(source)));
            mainNode.lastError = "";
            mainNode.pdfUrl = blobUrl;
            project.pdfUrl = blobUrl;
        }

        touchProject(projectId);
        persist();

        return { jobId: oid(), status: "Queued", mainNodeId: mainNode.id };
    },
};

/** Produces a realistic pdflatex log for the failure cases we simulate. */
const detectLatexFailure = (source: string, fileName: string): string => {
    const lines = source.split("\n");
    const preamble = `This is pdfTeX, Version 3.141592653-2.6-1.40.24 (TeX Live 2022) (preloaded format=pdflatex)
entering extended mode
(./${fileName}
LaTeX2e <2021-11-15> patch level 1
(/usr/share/texlive/texmf-dist/tex/latex/base/article.cls
Document Class: article 2021/10/04 v1.4n Standard LaTeX document class
)`;

    const KNOWN = new Set([
        "documentclass", "usepackage", "title", "author", "date", "today", "begin", "end",
        "maketitle", "section", "subsection", "subsubsection", "item", "textbf", "textit",
        "texttt", "emph", "underline", "includegraphics", "label", "ref", "cite", "input",
        "newpage", "tableofcontents", "bibliography", "bibliographystyle", "caption",
        "centering", "hline", "footnote", "LaTeX", "TeX", "newcommand", "renewcommand",
        // Front-matter commands of the IEEE / Springer conference templates.
        "IEEEauthorblockN", "IEEEauthorblockA", "and", "institute", "email", "keywords",
    ]);

    for (let index = 0; index < lines.length; index += 1) {
        const match = /\\([a-zA-Z]+)/.exec(lines[index]);
        if (match && !KNOWN.has(match[1])) {
            const lineNo = index + 1;
            return `${preamble}
! Undefined control sequence.
l.${lineNo} \\${match[1]}

The control sequence at the end of the top line
of your error message was never \\def'ed.

! Emergency stop.
l.${lineNo} \\${match[1]}

!  ==> Fatal error occurred, no output PDF file produced!`;
        }
    }

    if (!/\\end\{document\}/.test(source)) {
        return `${preamble}
Runaway argument?
! File ended while scanning use of \\document.
<inserted text>
                \\par
l.${lines.length}

! Emergency stop.
!  ==> Fatal error occurred, no output PDF file produced!`;
    }

    return "";
};
