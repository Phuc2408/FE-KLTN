import { isMockEnabled } from "./mock/config";

/** Project lifecycle, tree/file, compile, and sharing APIs are live in v1. */
export const SUPPORTS_PROJECT_ACTIONS = true;

export const MOCK_MODE = isMockEnabled();

export const SHARING_ENABLED = true;

/** Research Assistant (AI detection, review, guidelines and references) uses mocked analysis until the backend ships it. */
export const RESEARCH_ASSISTANT_ENABLED = true;

/** Conference review (advisor feedback on submitted PDFs) runs on the mock until the backend ships it. */
export const CONFERENCE_REVIEW_ENABLED = true;
