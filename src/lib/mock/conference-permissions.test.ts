import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockAdapter } from "./adapter";
import { conferenceStore } from "./conference-store";
import { mockAdminStore } from "./admin-store";
import { useAuthStore } from "@/stores/useAuthStore";
import type { IUser } from "@/types/base.type";

vi.mock("./config", () => ({ mockDelay: () => Promise.resolve() }));

const api = axios.create({ adapter: mockAdapter });
const input = { name: "RIVF", memberEmails: ["sv1@gm.uit.edu.vn", "sv2@gm.uit.edu.vn"] };

async function login(email: string) {
    await api.post("/auth/login", { email, password: "123" });
    const response = await api.get<{ data: IUser }>("/users/profile");
    useAuthStore.getState().setUser(response.data.data);
    return response.data.data;
}

describe("mock conference API authorization", () => {
    beforeEach(() => {
        localStorage.clear();
        useAuthStore.getState().setUser(null);
        mockAdminStore.reset();
        conferenceStore.reset();
    });

    it.each(["sv1@gm.uit.edu.vn", "sv2@gm.uit.edu.vn"])(
        "rejects a direct create request from %s even with a forged role in the payload",
        async (email) => {
            await login(email);
            await expect(api.post("/conferences", { ...input, academicRole: "advisor", role: "admin" }))
                .rejects.toMatchObject({ response: { status: 403 } });
            expect((await api.get("/conferences")).data.conferences).toEqual([]);
        }
    );

    it.each(["thay@uit.edu.vn", "admin@ftisu.vn"])("allows %s to create a conference", async (email) => {
        await login(email);
        expect((await api.post("/conferences", input)).status).toBe(201);
    });

    it("keeps invited students able to join and read a conference", async () => {
        await login("thay@uit.edu.vn");
        const { data: conference } = await api.post("/conferences", input);
        await login("sv1@gm.uit.edu.vn");
        expect((await api.get(`/conferences/${conference.id}`)).data.currentUserRole).toBe("student");
        await expect(api.patch(`/conferences/${conference.id}`, input))
            .rejects.toMatchObject({ response: { status: 403 } });
    });
});
