import { beforeEach, describe, expect, it } from "vitest";
import { getMockUser, setMockUserFromEmail } from "./identity";

describe("mock academic roles", () => {
    beforeEach(() => localStorage.clear());

    it.each(["sv1@gm.uit.edu.vn", "sv2@gm.uit.edu.vn", "student@example.com", "someone@uit.edu.vn", "advisor@uit.edu.vn"])(
        "defaults %s to student without inferring advisor access from the domain",
        (email) => {
            expect(setMockUserFromEmail(email)).toMatchObject({ role: "user", academicRole: "student" });
            expect(getMockUser().academicRole).toBe("student");
        }
    );

    it("assigns the designated advisor account and preserves administrator access", () => {
        expect(setMockUserFromEmail(" THAY@uit.edu.vn ")).toMatchObject({ role: "user", academicRole: "advisor" });
        expect(getMockUser().academicRole).toBe("advisor");
        expect(setMockUserFromEmail("admin@ftisu.vn").role).toBe("admin");
    });

    it("rehydrates legacy sessions with the assigned academic role", () => {
        const legacy = setMockUserFromEmail("thay@uit.edu.vn");
        delete legacy.academicRole;
        localStorage.setItem("kltn-mock-user-v1", JSON.stringify(legacy));
        expect(getMockUser().academicRole).toBe("advisor");

        localStorage.setItem("kltn-mock-user-v1", JSON.stringify({ ...legacy, email: "student@example.com", academicRole: "advisor" }));
        expect(getMockUser().academicRole).toBe("student");
    });
});
