import { clientApi } from "@/lib/api-instance";
import { IBackendRes } from "@/types/base.type";
import { AiDetectRequest, AiDetectionResult } from "../types/ai.type";

/**
 * Contract for the AI text-detection service.
 *
 * `POST /ai/detect` does not exist on the gateway yet — it is listed in
 * `PENDING_ENDPOINTS` (lib/mock/adapter.ts), so the mock answers it even when
 * the rest of the app talks to the real backend. The request/response shapes here are the contract the
 * backend should implement; nothing else in the app needs to change when it does.
 */
export const aiService = {
    detect: async (payload: AiDetectRequest) => {
        const res = await clientApi.post<AiDetectRequest, IBackendRes<AiDetectionResult>>(
            "/ai/detect",
            payload
        );

        if (!res.data) {
            throw new Error(res.message || "AI detection failed");
        }

        return res.data;
    },
};
