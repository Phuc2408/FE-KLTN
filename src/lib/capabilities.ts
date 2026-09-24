import { isMockEnabled } from "./mock/config";

/** Project lifecycle, tree/file, compile, and sharing APIs are live in v1. */
export const SUPPORTS_PROJECT_ACTIONS = true;

export const MOCK_MODE = isMockEnabled();

export const SHARING_ENABLED = true;
