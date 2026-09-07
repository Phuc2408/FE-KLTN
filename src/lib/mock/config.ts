/**
 * Mock mode lets the whole FE run without the backend. It is wired in as an
 * axios adapter (see `lib/mock/adapter.ts`), so every service call goes through
 * the exact same code path it will use against the real gateway — only the
 * transport is swapped. Turning it off is a one-line env change.
 *
 * Enable with NEXT_PUBLIC_USE_MOCK=true in .env.local
 */
export const isMockEnabled = () => process.env.NEXT_PUBLIC_USE_MOCK === "true";

/** Simulated network latency so loading states are actually visible. */
export const MOCK_LATENCY_MS = 260;

export const mockDelay = (ms: number = MOCK_LATENCY_MS) =>
    new Promise((resolve) => setTimeout(resolve, ms));
