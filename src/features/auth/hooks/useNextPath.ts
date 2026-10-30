"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => undefined;

/**
 * The `?next=` path AuthGuard attaches when it bounces a visitor to sign in,
 * e.g. a conference invite link. Read without useSearchParams so the auth
 * pages need no Suspense boundary.
 */
export const useNextPath = () =>
    useSyncExternalStore(
        subscribe,
        () => new URLSearchParams(window.location.search).get("next"),
        () => null
    );

export const withNext = (path: string, next: string | null) =>
    next ? `${path}?next=${encodeURIComponent(next)}` : path;
