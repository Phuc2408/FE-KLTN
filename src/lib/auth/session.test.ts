import { beforeEach, describe, expect, it } from "vitest";
import { clearSession, getAccessToken, getRefreshToken, isLocalSession, loginUrlFor, markLocalSession, safeInternalPath, storeSession } from "./session";

describe("browser session", () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
    });

    it("stores remembered sessions persistently", () => {
        storeSession({ accessToken: "access", refreshToken: "refresh" }, true);
        expect(localStorage.getItem("access_token")).toBe("access");
        expect(getRefreshToken()).toBe("refresh");
        expect(sessionStorage.getItem("access_token")).toBeNull();
    });

    it("keeps rotated tokens in the original storage", () => {
        storeSession({ accessToken: "old", refreshToken: "old-refresh" }, false);
        storeSession({ accessToken: "new", refreshToken: "new-refresh" });
        expect(sessionStorage.getItem("access_token")).toBe("new");
        expect(getAccessToken()).toBe("new");
    });

    it("clears only auth keys and rejects external next URLs", () => {
        localStorage.setItem("project-cache", "keep");
        storeSession({ accessToken: "access", refreshToken: "refresh" }, true);
        clearSession();
        expect(localStorage.getItem("project-cache")).toBe("keep");
        expect(safeInternalPath("//evil.example")).toBe("/dashboard");
        expect(loginUrlFor("/editor/123?tab=pdf")).toContain(encodeURIComponent("/editor/123?tab=pdf"));
    });

    it('replaces legacy tokens with a non-secret local cookie-session hint', () => {
        storeSession({accessToken:'legacy-access',refreshToken:'legacy-refresh'},true);
        sessionStorage.setItem('refresh_token','stale-refresh');
        markLocalSession(false);
        expect(isLocalSession()).toBe(true);
        expect(getAccessToken()).toBeNull();
        expect(getRefreshToken()).toBeNull();
        for (const storage of [localStorage,sessionStorage]) {
            expect(storage.getItem('access_token')).toBeNull();
            expect(storage.getItem('refresh_token')).toBeNull();
        }
        expect(localStorage.getItem('auth_provider')).toBe('local');
    });
});
