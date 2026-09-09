import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { mockDelay } from "./config";
import { mockStore } from "./store";
import { detectAiText } from "./ai";
import { getMockUser, setMockUser, setMockUserFromEmail } from "./identity";
import { mockAdminStore } from "./admin-store";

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

const ok = (config: InternalAxiosRequestConfig, data: unknown, status = 200): AxiosResponse => ({
    data,
    status,
    statusText: "OK",
    headers: {},
    config,
});

const fail = (status: number, message: string) =>
    Promise.reject({
        isAxiosError: true,
        message,
        response: { status, data: { success: false, message } },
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

export const mockAdapter: AxiosAdapter = async (config) => {
    await mockDelay();

    const rawUrl = config.url ?? "";
    const path = rawUrl.split("?")[0].replace(/^\/+|\/+$/g, "");
    const segments = path.split("/").filter(Boolean);
    const method = (config.method ?? "get").toLowerCase();

    const context: MockContext = { method, path, segments, body: readBody(config), config };

    try {
        const response =
            (await handleAuth(context)) ??
            (await handleProjects(context)) ??
            (await handleInvitations(context)) ??
            (await handleAdmin(context)) ??
            (await handleAi(context));

        if (response) {
            return response;
        }
    } catch (error) {
        // A handler that already rejected with a shaped failure keeps its own
        // status and message; anything else is a thrown Error from the store.
        if (typeof error === "object" && error !== null && "response" in error) {
            return Promise.reject(error);
        }

        return fail(400, error instanceof Error ? error.message : "Mock request failed");
    }

    return fail(404, `No mock handler for ${method.toUpperCase()} /${path}`);
};

// ---------------------------------------------------------------- auth

async function handleAuth({ method, path, body, config }: MockContext) {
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
            return fail(401, "Email hoặc mật khẩu không đúng.");
        }

        const user = setMockUserFromEmail(email);
        const account = mockAdminStore.ensureAccount(user, true);
        if (account.status === "banned") {
            return fail(403, account.banReason
                ? `Tài khoản đã bị khóa: ${account.banReason}`
                : "Tài khoản đã bị khóa.");
        }
        return ok(config, {
            success: true,
            message: "Đăng nhập thành công.",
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
            message: "Đăng ký tài khoản thành công!",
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

    // GET /projects
    if (method === "get" && rest.length === 0) {
        return ok(config, { projects: mockStore.listProjects(user) });
    }

    // POST /projects/nodes
    if (method === "post" && rest[0] === "nodes") {
        return ok(
            config,
            mockStore.createNode(
                String(body.projectId ?? ""),
                String(body.name ?? "untitled.tex"),
                String(body.type ?? "file"),
                body.parentId ? String(body.parentId) : undefined
            )
        );
    }

    // POST /projects/compile
    if (method === "post" && rest[0] === "compile") {
        return ok(config, mockStore.compile(String(body.projectId ?? "")));
    }

    // POST /projects/assets  (multipart)
    if (method === "post" && rest[0] === "assets") {
        const form = config.data as FormData;
        const file = form.get("file") as File | null;
        const projectId = String(form.get("projectId") ?? "");
        const parentId = form.get("parentId") ? String(form.get("parentId")) : undefined;

        if (!file) {
            return fail(400, "file is required");
        }

        const dataUrl = await fileToDataUrl(file);
        return ok(config, mockStore.uploadAsset(projectId, file.name, file.type, dataUrl, parentId));
    }

    // GET /projects/assets/:nodeId
    if (method === "get" && rest[0] === "assets" && rest[1]) {
        const asset = mockStore.getAsset(rest[1]);
        return ok(config, asset);
    }

    // PATCH /projects/rename
    if (method === "patch" && rest[0] === "rename") {
        return ok(config, mockStore.renameNode(String(body.nodeId ?? ""), String(body.newName ?? "")));
    }

    // GET|PATCH /projects/file/:nodeId
    if (rest[0] === "file" && rest[1]) {
        if (method === "get") {
            return ok(config, mockStore.getFileContent(rest[1]));
        }
        if (method === "patch") {
            return ok(config, mockStore.updateFileContent(rest[1], String(body.content ?? "")));
        }
    }

    // GET /projects/:projectId/tree
    if (method === "get" && rest[1] === "tree") {
        return ok(config, mockStore.getTree(rest[0]));
    }

    // --- Proposed endpoints: not implemented by the gateway yet -------------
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

    // DELETE /projects/:projectId/project
    if (method === "delete" && rest[1] === "project") {
        return ok(config, mockStore.deleteProject(rest[0]));
    }
    // -----------------------------------------------------------------------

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
        });
    }

    // DELETE /projects/:nodeId  (node-scoped, matching the current gateway)
    if (method === "delete" && rest.length === 1) {
        return ok(config, mockStore.deleteNode(rest[0]));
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
        return fail(403, "Bạn không có quyền truy cập khu vực quản trị.");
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
            data: detectAiText(String(body.text ?? "")),
        });
    }

    return null;
}
