import { isMockEnabled } from "./mock/config";

/**
 * Some screens depend on endpoints the gateway has not shipped yet
 * (project rename/clone/delete, main-entry selection, AI detection).
 *
 * In mock mode they are fully available. Against the real backend they would
 * 404, so the UI hides or disables them instead of offering a broken button.
 * Delete this flag once the gateway implements the endpoints listed in
 * `docs/pending-endpoints.md`.
 */
export const SUPPORTS_PROPOSED_ENDPOINTS = isMockEnabled();

export const MOCK_MODE = isMockEnabled();

/** Enable after the gateway ships the member/invitation endpoints in README. */
export const SHARING_ENABLED =
    isMockEnabled() || process.env.NEXT_PUBLIC_SHARING_ENABLED === "true";
