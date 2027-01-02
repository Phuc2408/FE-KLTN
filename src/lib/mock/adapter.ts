import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { mockDelay } from "./config";
import { mockStore } from "./store";
import { detectAiText } from "./ai";
import { getMockUser, setMockUser, setMockUserFromEmail } from "./identity";
import { mockAdminStore } from "./admin-store";
import { conferenceStore } from "./conference-store";
import { fileVault } from "./file-vault";
import { useAuthStore } from "@/stores/useAuthStore";

/**
 * An axios adapter that answers requests from the in-memory mock store.
 * Because it plugs in at the transport layer, every service, interceptor and
 * error path behaves exactly as it will against the real gateway.
 */

interface MockContext {
    method: string;
    path: string;
    segments: string[];
    body: Record<string, unknown>;
    config: InternalAxiosRequestConfig;
}

/**
 * Responses are copies, as they would be after a trip over the network. The
 * stores hand out their live objects; passing those straight to React let a
 * later store mutation change component state behind React's back.
 */
const detach = (data: unknown) => (data instanceof Blob ? data : structuredClone(data));

const ok = (config: InternalAxiosRequestConfig, data: unknown, status = 200): AxiosResponse => ({
    data: detach(data),
    status,
    statusText: "OK",
    headers: {},
    config,
});

const fail = (status: number, message: string, code?: string) =>
    Promise.reject({
        isAxiosError: true,
        message,
        response: { status, data: { success: false, message, ...(code ? { code } : {}) } },
    });

const readBody = (config: InternalAxiosRequestConfig): Record<string, unknown> => {
    if (!config.data || config.data instanceof FormData) {
        return {};
    }

    if (typeof config.data === "string") {
        try {
            return JSON.parse(config.data);
        } catch {
            return {};
        }
    }

    return config.data as Record<string, unknown>;
};

const fileToDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Unable to read file"));
        reader.readAsDataURL(file);
    });

const normalizePath = (config: InternalAxiosRequestConfig) =>
    (config.url ?? "").split("?")[0].replace(/^\/+|\/+$/g, "");

export const mockAdapter: AxiosAdapter = async (config) => {
    await mockDelay();

    const path = normalizePath(config);
    const segments = path.split("/").filter(Boolean);
    const method = (config.method ?? "get").toLowerCase();

    const context: MockContext = { method, path, segments, body: readBody(config), config };

    try {
        const response =
            (await handleAuth(context)) ??
            (await handleProjects(context)) ??
            (await handleInvitations(context)) ??
            (await handleAdmin(context)) ??
            (await handleAi(context)) ??
            (await handleConferences(context));

        if (response) {
            return response;
        }
    } catch (error) {
        // A handler that already rejected with a shaped failure keeps its own
        // status and message; anything else is a thrown Error from the store.
        if (typeof error === "object" && error !== null && "response" in error) {
            if (path.startsWith('v1/auth/')) {
                const failure = error as { response: { data: { success?: boolean; message?: string; code?: string; error?: unknown } } };
                const data = failure.response.data;
                if (!data.error) failure.response.data = { success: false, error: { code: data.code ?? 'INVALID_REQUEST', message: data.message ?? 'The request is invalid.' } };
            }
            return Promise.reject(error);
        }

        const status = (error as { status?: number }).status ?? 400;
        return fail(status, error instanceof Error ? error.message : "Mock request failed", (error as { code?: string }).code);
    }

    return fail(404, `No mock handler for ${method.toUpperCase()} /${path}`);
};

// ---------------------------------------------------------------- auth

async function handleAuth({ method, path, body, config }: MockContext) {
    if (path === 'auth/local/session' || path === 'auth/local/refresh') return ok(config, { success: true, data: getMockUser() });
    if (path === 'auth/local/logout') return ok(config, { success: true, data: { message: 'Signed out.' } });
    if (path.startsWith('v1/auth/')) return handleContractAuth({ method, path, body, config, segments: path.split('/') });
    if (method === "post" && path === "auth/refresh") {
        const refreshToken = String(body.refreshToken ?? "");
        if (!refreshToken.startsWith("mock-refresh-")) {
            return fail(401, "Refresh token is invalid or expired.");
        }
        return ok(config, {
            accessToken: `mock-access-${Date.now()}`,
            refreshToken: `mock-refresh-${Date.now()}`,
        });
    }

    if (method === "post" && path === "auth/logout") {
        return ok(config, undefined, 204);
    }

    if (method === "post" && path === "auth/forgot-password") {
        const email = String(body.email ?? "").trim().toLowerCase();
        if (!email) return fail(400, "Email is required.");
        return ok(config, {
            success: true,
            message: "If that account exists, a password reset link has been sent.",
            resetUrl: `/auth/reset-password/mock-reset-token?email=${encodeURIComponent(email)}`,
        });
    }

    if (method === "post" && path === "auth/reset-password") {
        const token = String(body.token ?? "");
        const password = String(body.password ?? "");
        if (!token || password.length < 8) {
            return fail(400, "The reset link is invalid or the password is too short.");
        }
        return ok(config, { success: true, message: "Password updated successfully." });
    }

    if (method === "post" && path === "auth/login") {
        const email = String(body.email ?? "");
        const password = String(body.password ?? "");

        if (!email || !password) {
            return fail(401, "The email or password is incorrect.");
        }

        const user = setMockUserFromEmail(email);
        const account = mockAdminStore.ensureAccount(user, true);
        if (account.status === "banned") {
            return fail(403, account.banReason
                ? `The account is banned: ${account.banReason}`
                : "The account is banned.");
        }
        return ok(config, {
            success: true,
            message: "Signed in.",
            accessToken: `mock-access-${Date.now()}`,
            refreshToken: `mock-refresh-${Date.now()}`,
            userId: user.id,
        });
    }

    if (method === "post" && path === "auth/register") {
        const user = setMockUserFromEmail(String(body.email ?? "mock@example.com"));
        mockAdminStore.ensureAccount(user);
        return ok(config, {
            success: true,
            message: "Account created.",
            userId: user.id,
        });
    }

    if (method === "get" && path === "users/profile") {
        return ok(config, { success: true, message: "OK", data: getMockUser() });
    }

    if (method === "patch" && path === "users/profile") {
        const current = getMockUser();
        const updated = setMockUser({
            ...current,
            first_name: String(body.firstName ?? current.first_name).trim(),
            last_name: String(body.lastName ?? current.last_name).trim(),
        });
        mockAdminStore.ensureAccount(updated);
        return ok(config, { success: true, message: "Profile updated.", data: updated });
    }

    return null;
}

/** Keep preview mode on the same public FTISU field names as the real API. */
async function handleContractAuth(context: MockContext): Promise<AxiosResponse | null> {
    const { method, path, body, config } = context;
    const action = path.slice('v1/auth/'.length);
    const user = () => {
        const value = getMockUser();
        const scopes = String(body.scope ?? 'openid profile email').split(/\s+/);
        return { id: value.id, ...(scopes.includes('email') ? {email:value.email} : {}),
            ...(scopes.includes('profile') ? {full_name:value.full_name ?? `${value.first_name} ${value.last_name}`.trim(),
            roles:value.roles ?? [value.role === 'admin' ? 'Admin' : value.academicRole === 'advisor' ? 'Lecturer' : 'Student']} : {}) };
    };
    const envelope = (data: unknown) => ok(config, { success: true, data });
    if (['login', 'register', 'refresh'].includes(action) && body.client_id !== 'aio-local') return fail(401, 'The client details are invalid.', 'INVALID_CLIENT');
    if ('roles' in body || 'role' in body || 'academicRole' in body) return fail(400, 'Roles cannot be self-assigned.', 'VALIDATION_ERROR');
    if (body.scope !== undefined && String(body.scope).trim().split(/\s+/).some(scope=>!['openid','profile','email'].includes(scope))) return fail(400,'The scope is not granted.','INVALID_SCOPE');
    if (method === 'get' && action === 'me') return envelope(user());
    if (method !== 'post') return null;
    if (action === 'verify') return fail(403, 'Only a confidential client can verify tokens.', 'UNAUTHORIZED_CLIENT');
    if (action === 'logout') return envelope({ message: 'Signed out.' });
    if (action === 'change-password') {
        if (!body.current_password || String(body.new_password ?? '').length < 8 || body.new_password !== body.confirm_password) return fail(400, 'The password is invalid.', 'VALIDATION_ERROR');
        return envelope({ message: 'Password changed.' });
    }
    const legacyBody = { ...body };
    if (action === 'refresh') legacyBody.refreshToken = body.refresh_token;
    if (action === 'register') {
        if (!body.student_code || !body.full_name || body.email_kind !== 'PERSONAL' || !body.personal_email ||
            String(body.password ?? '').length < 8 || body.password !== body.confirm_password) return fail(400, 'The sign-up details are invalid.', 'VALIDATION_ERROR');
        legacyBody.email = body.personal_email;
    }
    if (action === 'reset-password') {
        if (body.new_password !== body.confirm_password) return fail(400, 'The passwords do not match.', 'VALIDATION_ERROR');
        legacyBody.password = body.new_password;
    }
    const result = await handleAuth({ ...context, path: `auth/${action}`, body: legacyBody });
    if (!result) return null;
    if (action === 'register') {
        const name=String(body.full_name).trim().split(/\s+/);
        setMockUser({...getMockUser(),first_name:name[0],last_name:name.slice(1).join(' '),full_name:String(body.full_name).trim(),roles:['Student']});
    }
    const data = result.data as Record<string, unknown>;
    if (action === 'login' || action === 'refresh') return envelope({
        access_token: data.accessToken, refresh_token: data.refreshToken, token_type: 'Bearer',
        expires_in: 900, scope: String(body.scope ?? 'openid profile email'),
        ...(action === 'login' ? { user: user() } : {}),
    });
    if (action === 'forgot-password') return ok(config, { message: data.message });
    return envelope({ message: data.message });
}

// ------------------------------------------------------------- projects

async function handleProjects(context: MockContext) {
    const { method, segments, body, config } = context;
    const user = getMockUser();

    if (segments[0] !== "projects") {
        return null;
    }

    const rest = segments.slice(1);

    // POST /projects
    if (method === "post" && rest.length === 0) {
        return ok(config, mockStore.createProject(String(body.name ?? "Untitled Document"), user));
    }

    // GET /projects?view=...&search=...
    if (method === "get" && rest.length === 0) {
        const params = (config.params ?? {}) as { view?: string; search?: string };
        const term = String(params.search ?? "").trim().toLowerCase();
        const view = String(params.view ?? "all");
        const projects = mockStore.listProjects(user).filter((project) => {
            const status = project.status ?? "active";
            const matchesView = view === "shared"
                ? status === "active" && project.access === "shared"
                : view === "archived" || view === "trashed"
                    ? status === view
                    : status === "active";
            return matchesView && (!term || project.title.toLowerCase().includes(term));
        });
        return ok(config, { projects });
    }

    // POST /projects/:projectId/nodes
    if (method === "post" && rest[0] && rest[1] === "nodes" && rest.length === 2) {
        return ok(
            config,
            mockStore.createNode(
                rest[0],
                String(body.name ?? "untitled.tex"),
                String(body.type ?? "file"),
                body.parentId ? String(body.parentId) : undefined
            )
        );
    }

    // POST /projects/:projectId/compilations
    if (method === "post" && rest[0] && rest[1] === "compilations" && rest.length === 2) {
        return ok(config, mockStore.compile(rest[0]), 202);
    }

    // POST /projects/:projectId/assets  (multipart)
    if (method === "post" && rest[0] && rest[1] === "assets" && rest.length === 2) {
        const form = config.data as FormData;
        const file = form.get("file") as File | null;
        const parentId = form.get("parentId") ? String(form.get("parentId")) : undefined;

        if (!file) {
            return fail(400, "file is required");
        }

        const dataUrl = await fileToDataUrl(file);
        return ok(config, mockStore.uploadAsset(rest[0], file.name, file.type, dataUrl, parentId));
    }

    // GET /projects/:projectId/assets/:nodeId
    if (method === "get" && rest[1] === "assets" && rest[2]) {
        const asset = mockStore.getAsset(rest[2]);
        return ok(config, asset);
    }

    // PATCH|DELETE /projects/:projectId/nodes/:nodeId
    if (rest[1] === "nodes" && rest[2]) {
        if (method === "patch") {
            return ok(config, mockStore.renameNode(rest[2], String(body.newName ?? "")));
        }
        if (method === "delete") {
            return ok(config, mockStore.deleteNode(rest[2]));
        }
    }

    // GET|PATCH /projects/:projectId/files/:nodeId
    if (rest[1] === "files" && rest[2]) {
        if (method === "get") {
            return ok(config, mockStore.getFileContent(rest[2]));
        }
        if (method === "patch") {
            return ok(config, mockStore.updateFileContent(rest[2], String(body.content ?? "")));
        }
    }

    // GET /projects/:projectId/tree
    if (method === "get" && rest[1] === "tree") {
        return ok(config, mockStore.getTree(rest[0]));
    }

    // PATCH /projects/:projectId/title
    if (method === "patch" && rest[1] === "title") {
        return ok(config, mockStore.renameProject(rest[0], String(body.title ?? "")));
    }

    // PATCH /projects/:projectId/main-entry
    if (method === "patch" && rest[1] === "main-entry") {
        return ok(config, mockStore.setMainNode(rest[0], String(body.nodeId ?? "")));
    }

    // PATCH /projects/:projectId/status
    if (method === "patch" && rest[1] === "status") {
        const status = String(body.status ?? "active") as "active" | "archived" | "trashed";
        return ok(config, mockStore.setProjectStatus(rest[0], status));
    }

    // GET|POST /projects/:projectId/invitations
    if (rest[1] === "invitations" && rest.length === 2) {
        if (method === "get") {
            return ok(config, mockStore.getProjectInvitations(rest[0], user));
        }
        if (method === "post") {
            return ok(
                config,
                mockStore.createInvitation(
                    rest[0],
                    String(body.email ?? ""),
                    String(body.role ?? "editor") as "editor" | "viewer",
                    user
                ),
                201
            );
        }
    }

    // DELETE /projects/:projectId/invitations/:invitationId
    if (method === "delete" && rest[1] === "invitations" && rest[2]) {
        return ok(config, mockStore.revokeInvitation(rest[0], rest[2], user));
    }

    // GET /projects/:projectId/members
    if (method === "get" && rest[1] === "members" && rest.length === 2) {
        return ok(config, mockStore.getProjectMembers(rest[0], user));
    }

    // PATCH|DELETE /projects/:projectId/members/:memberId
    if (rest[1] === "members" && rest[2]) {
        if (method === "patch") {
            return ok(
                config,
                mockStore.updateMemberRole(
                    rest[0],
                    rest[2],
                    String(body.role ?? "viewer") as "editor" | "viewer",
                    user
                )
            );
        }
        if (method === "delete") {
            return ok(config, mockStore.removeMember(rest[0], rest[2], user));
        }
    }

    // POST /projects/:projectId/clone
    if (method === "post" && rest[1] === "clone") {
        return ok(config, mockStore.cloneProject(rest[0], user));
    }

    // GET /projects/:projectId/zip
    if (method === "get" && rest[1] === "zip" && rest.length === 2) {
        return ok(config, await mockStore.exportZip(rest[0]));
    }

    // GET /projects/:projectId
    if (method === "get" && rest.length === 1) {
        const project = mockStore.getProject(rest[0], user);
        if (!project) {
            return fail(404, "Project not found");
        }

        return ok(config, {
            id: project.id,
            title: project.title,
            rootNodeId: project.rootNodeId,
            createdAt: project.createdAt,
            updatedAt: project.updatedAt,
            mainNodeId: project.mainNodeId ?? "",
            currentUserRole: project.currentUserRole,
            ownerName: project.ownerName,
            ...(project.pdfUrl ? { pdfUrl: project.pdfUrl } : {}),
        });
    }

    // DELETE /projects/:projectId
    if (method === "delete" && rest.length === 1) {
        conferenceStore.assertProjectDeletable(rest[0]);
        return ok(config, mockStore.deleteProject(rest[0]));
    }

    return null;
}

// ------------------------------------------------------------------ admin

async function handleAdmin({ method, segments, body, config }: MockContext) {
    if (segments[0] !== "admin") {
        return null;
    }

    const actor = getMockUser();
    if (actor.role !== "admin") {
        return fail(403, "You do not have access to the administration area.");
    }

    const rest = segments.slice(1);
    if (method === "get" && rest[0] === "stats" && rest.length === 1) {
        return ok(config, mockAdminStore.getStats());
    }
    if (method === "get" && rest[0] === "users" && rest.length === 1) {
        return ok(config, mockAdminStore.listUsers());
    }
    if (method === "get" && rest[0] === "audit-logs" && rest.length === 1) {
        return ok(config, mockAdminStore.listAuditLogs());
    }
    if (method === "patch" && rest[0] === "users" && rest[1] && rest[2] === "status") {
        return ok(config, mockAdminStore.setStatus(
            rest[1],
            String(body.status ?? "active") as "active" | "banned",
            actor,
            {
                reason: body.reason ? String(body.reason) : undefined,
                bannedUntil: body.bannedUntil ? String(body.bannedUntil) : undefined,
            }
        ));
    }
    if (method === "post" && rest[0] === "users" && rest[1] && rest[2] === "password-reset") {
        return ok(config, mockAdminStore.requestPasswordReset(rest[1], actor));
    }
    if (method === "post" && rest[0] === "users" && rest[1] && rest[2] === "revoke-sessions") {
        return ok(config, mockAdminStore.revokeSessions(rest[1], actor));
    }

    return null;
}

// ----------------------------------------------------------- invitations

async function handleInvitations({ method, segments, config }: MockContext) {
    if (segments[0] !== "invitations" || !segments[1]) {
        return null;
    }

    const token = segments[1];
    if (method === "get" && segments.length === 2) {
        return ok(config, mockStore.getInvitation(token));
    }
    if (method === "post" && segments[2] === "accept") {
        return ok(config, mockStore.respondToInvitation(token, "accepted", getMockUser()));
    }
    if (method === "post" && segments[2] === "decline") {
        return ok(config, mockStore.respondToInvitation(token, "declined", getMockUser()));
    }

    return null;
}

// ------------------------------------------------------------------- ai

async function handleAi({ method, path, body, config }: MockContext) {
    if (method === "post" && path === "ai/detect") {
        return ok(config, {
            success: true,
            message: "OK",
            data: detectAiText(String(body.text ?? ""), body.sourceFormat === 'latex' ? 'latex' : 'text'),
        });
    }

    if (method === 'post' && path === 'ai/detect-file') {
        const file = config.data instanceof FormData ? config.data.get('file') : null;
        if (!(file instanceof File)) return fail(400, 'The upload is missing a file.', 'VALIDATION_FAILED');
        if (file.size > 20 * 1024 * 1024) return fail(413, 'The file is larger than the 20 MB limit.', 'UPLOAD_TOO_LARGE');
        if (/\.pdf$/i.test(file.name)) return fail(503, 'Mock mode analyses TXT only; use the real backend to read PDFs.', 'DEPENDENCY_UNAVAILABLE');
        if (!/\.txt$/i.test(file.name)) return fail(400, 'Only TXT/PDF are supported.', 'VALIDATION_FAILED');
        const text = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('Could not read the TXT file.'));
            reader.readAsText(file, 'utf-8');
        });
        const data = detectAiText(text);
        data.input = { format: 'txt', filename: file.name };
        return ok(config, { success: true, message: 'MOCK', data });
    }

    return null;
}

// ---------------------------------------------------------- conferences

/** Whoever the app is signed in as, falling back on the mock identity. */
const conferenceUser = () => useAuthStore.getState().user ?? getMockUser();

const readSettings = (body: Record<string, unknown>) => ({
    name: String(body.name ?? ""),
    description: String(body.description ?? ""),
    website: String(body.website ?? ""),
    deadline: body.deadline ? String(body.deadline) : null,
    maxPages: body.maxPages ? Number(body.maxPages) : null,
    templateId: String(body.templateId ?? "article"),
    templateName: String(body.templateName ?? ""),
    templateContent: String(body.templateContent ?? ""),
});

async function handleConferences({ method, segments, body, config }: MockContext) {
    conferenceStore.reload();
    const user = conferenceUser();
    const [root, id, sub, subId, leaf] = segments;

    if (root === "notifications") {
        if (method === "get" && !id) {
            return ok(config, { notifications: conferenceStore.listNotifications(user) });
        }
        if (method === "post" && id === "read") {
            const ids = Array.isArray(body.ids) ? body.ids.map(String) : null;
            return ok(config, conferenceStore.markNotificationsRead(ids, user));
        }
        return null;
    }

    if (root === "conferences") {
        // GET /conferences/invites/:code · POST /conferences/invites/:code/join
        if (id === "invites" && sub) {
            if (method === "get" && !subId) {
                return ok(config, conferenceStore.getInvite(sub, user));
            }
            if (method === "post" && subId === "join") {
                return ok(config, conferenceStore.joinByInvite(sub, user));
            }
            return null;
        }
        if (method === "get" && !id) {
            return ok(config, { conferences: conferenceStore.listConferences(user) });
        }
        if (method === "post" && !id) {
            const memberEmails = Array.isArray(body.memberEmails) ? body.memberEmails.map(String) : [];
            const reviewerEmails = Array.isArray(body.reviewerEmails) ? body.reviewerEmails.map(String) : [];
            return ok(config, conferenceStore.createConference({ ...readSettings(body), memberEmails, reviewerEmails }, user), 201);
        }
        if (method === "get" && id && !sub) {
            return ok(config, conferenceStore.getConference(id, user));
        }
        if (method === "patch" && id && !sub) {
            return ok(config, conferenceStore.updateConference(id, readSettings(body), user));
        }
        if (method === "post" && id && sub === "invite-code") {
            return ok(config, conferenceStore.regenerateInvite(id, user));
        }
        if (method === "delete" && id && !sub) {
            const { removedFileIds } = conferenceStore.deleteConference(id, user);
            await fileVault.remove(removedFileIds);
            return ok(config, {});
        }
        if (method === "put" && id && sub === "members") {
            const emails = Array.isArray(body.emails) ? body.emails.map(String) : [];
            return ok(config, conferenceStore.setMembers(id, emails, user));
        }
        if (method === 'put' && id && sub === 'reviewers') {
            return ok(config, conferenceStore.setReviewers(id, Array.isArray(body.emails) ? body.emails.map(String) : [], user));
        }
        if (method === "post" && id && sub === "papers") {
            return ok(
                config,
                conferenceStore.createPaper(
                    id,
                    { projectId: String(body.projectId ?? ""), title: String(body.title ?? "") },
                    user
                ),
                201
            );
        }

        // Groups: /conferences/:conferenceId/groups[/:groupId[/invite-code|members[/:email]|remind]]
        if (id && sub === "groups") {
            if (method === "post" && !subId) {
                return ok(config, conferenceStore.createGroup(id, String(body.name ?? ""), user), 201);
            }
            if (!subId) {
                return null;
            }
            if (method === "patch" && !leaf) {
                return ok(config, conferenceStore.renameGroup(subId, String(body.name ?? ""), user));
            }
            if (method === "delete" && !leaf) {
                conferenceStore.deleteGroup(subId, user);
                return ok(config, {});
            }
            if (method === "post" && leaf === "invite-code") {
                return ok(config, conferenceStore.regenerateGroupInvite(subId, user));
            }
            if (method === "post" && leaf === "members") {
                const emails = Array.isArray(body.emails) ? body.emails.map(String) : [];
                return ok(config, conferenceStore.addGroupMembers(subId, emails, user));
            }
            if (method === "delete" && leaf === "members" && segments[5]) {
                return ok(config, conferenceStore.removeGroupMember(subId, decodeURIComponent(segments[5]), user));
            }
            if (method === "post" && leaf === "remind") {
                return ok(config, conferenceStore.remindGroup(subId, String(body.note ?? ""), user));
            }
        }
        return null;
    }

    if (root !== "papers" || !id) {
        return null;
    }

    // GET /papers/links — the caller's projects that are papers
    if (method === "get" && id === "links" && !sub) {
        return ok(config, { links: conferenceStore.listPaperLinks(user) });
    }
    // GET /papers/by-project/:projectId
    if (method === "get" && id === "by-project" && sub) {
        return ok(config, conferenceStore.getPaperByProject(sub, user));
    }
    if (method === "get" && !sub) {
        return ok(config, conferenceStore.getPaper(id, user));
    }
    // PATCH /papers/:paperId  { title }
    if (method === "patch" && !sub) {
        return ok(config, conferenceStore.updatePaper(id, { title: String(body.title ?? "") }, user));
    }
    // DELETE /papers/:paperId — the project itself is kept
    if (method === "delete" && !sub) {
        const { removedFileIds } = conferenceStore.removePaper(id, user);
        await fileVault.remove(removedFileIds);
        return ok(config, {});
    }

    // POST /papers/:paperId/versions  (multipart: pdf, note)
    if (method === "post" && sub === "versions" && !subId) {
        const form = config.data as FormData;
        const file = form.get("pdf") as File | null;
        if (!file) {
            return fail(400, "The PDF file is missing.");
        }

        const pageCount = Number(form.get("pageCount")) || null;
        const result = conferenceStore.submitVersion(
            id,
            { fileName: file.name || "paper.pdf", size: file.size, pageCount },
            String(form.get("note") ?? ""),
            user
        );
        await fileVault.put(result.version.id, file);
        return ok(config, result.paper, 201);
    }

    // GET /papers/:paperId/versions/:versionId/pdf
    if (method === "get" && sub === "versions" && subId && leaf === "pdf") {
        const { paper } = conferenceStore.getPaper(id, user);
        if (!paper.versions.some((version) => version.id === subId)) {
            return fail(404, "Version not found.");
        }

        const blob = await fileVault.get(subId);
        return blob ? ok(config, blob) : fail(404, "This version’s PDF is no longer in this browser.");
    }

    // POST /papers/:paperId/comments  (multipart: fields + images[])
    if (method === "post" && sub === "comments" && !subId) {
        const form = config.data as FormData;
        const images = form.getAll("images").filter((item): item is File => item instanceof File);
        const comment = conferenceStore.addComment(
            id,
            {
                versionId: String(form.get("versionId") ?? ""),
                ...(form.get('scope') === 'paper' ? { scope: 'paper' as const } : {}),
                ...(form.get('parentId') ? { parentId: String(form.get('parentId')) } : {}),
                page: Number(form.get("page")),
                x: Number(form.get("x")),
                y: Number(form.get("y")),
                text: String(form.get("text") ?? ""),
                ...(form.get('selection') ? { selection: JSON.parse(String(form.get('selection'))) as import('@/features/conferences/types/conference.type').PdfTextSelection } : {}),
            },
            images.map((image) => ({ name: image.name || "image", mimeType: image.type, size: image.size })),
            user
        );
        await Promise.all(
            comment.attachments.map((attachment, index) => fileVault.put(attachment.id, images[index]))
        );
        return ok(config, comment, 201);
    }

    // GET /papers/:paperId/attachments/:attachmentId
    if (method === "get" && sub === "attachments" && subId) {
        conferenceStore.getAttachment(id, subId, user);
        const blob = await fileVault.get(subId);
        return blob ? ok(config, blob) : fail(404, "The image is no longer in this browser.");
    }
    if (method === "patch" && sub === "comments" && subId) {
        return ok(config, conferenceStore.setCommentResolved(id, subId, Boolean(body.resolved), user));
    }
    if (method === "delete" && sub === "comments" && subId) {
        const { removedFileIds } = conferenceStore.deleteComment(id, subId, user);
        await fileVault.remove(removedFileIds);
        return ok(config, {});
    }

    if (method === "post" && sub === "review") {
        const decision = body.decision === "approved" ? "approved" : "changes_requested";
        return ok(config, conferenceStore.review(id, decision, String(body.note ?? ""), user, String(body.versionId ?? '')));
    }
    if (method === "post" && (sub === "complete" || sub === 'external-submissions')) {
        return ok(config, conferenceStore.completePaper(id, user, String(body.versionId ?? '')));
    }

    return null;
}
