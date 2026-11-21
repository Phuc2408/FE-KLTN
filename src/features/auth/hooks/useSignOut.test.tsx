import { act, createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, hasSession, markFtisuSession, markLocalSession, storeSession } from '@/lib/auth/session';
import { useSignOut } from './useSignOut';

const mocks = vi.hoisted(() => ({ logout: vi.fn(), setLogout: vi.fn(), push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('../services/auth.service', () => ({ authService: { logout: mocks.logout } }));
vi.mock('@/stores/useAuthStore', () => ({
    useAuthStore: (selector: (state: { setLogout: () => void }) => unknown) => selector({ setLogout: mocks.setLogout }),
}));

describe('shared sign-out', () => {
    let root: Root;
    let signOut: () => Promise<void>;
    function Harness() {
        const callback = useSignOut();
        useEffect(() => { signOut = callback; }, [callback]);
        return null;
    }
    beforeEach(async () => {
        vi.clearAllMocks();
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        clearSession();
        mocks.logout.mockResolvedValue(undefined);
        mocks.setLogout.mockImplementation(clearSession);
        root = createRoot(document.createElement('div'));
        await act(async () => root.render(createElement(Harness)));
    });
    afterEach(async () => {
        await act(async () => root.unmount());
        vi.unstubAllGlobals();
    });

    it('logs out cookie-based FTISU sessions without a local refresh token', async () => {
        markFtisuSession();
        await act(async () => signOut());
        expect(mocks.logout).toHaveBeenCalledWith(undefined);
        expect(hasSession()).toBe(false);
        expect(mocks.push).toHaveBeenCalledWith('/auth/login');
    });

    it('keeps the local-account refresh-token logout flow', async () => {
        storeSession({ accessToken: 'test-access', refreshToken: 'test-refresh' });
        await act(async () => signOut());
        expect(mocks.logout).toHaveBeenCalledWith('test-refresh');
        expect(hasSession()).toBe(false);
    });

    it('revokes local HttpOnly sessions even though there is no browser refresh token', async () => {
        markLocalSession();
        await act(async () => signOut());
        expect(mocks.logout).toHaveBeenCalledWith(undefined);
        expect(hasSession()).toBe(false);
        expect(mocks.push).toHaveBeenCalledWith('/auth/login');
    });

    it('clears the local session even if server logout fails', async () => {
        markFtisuSession();
        mocks.logout.mockRejectedValue(new Error('Network unavailable'));
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        await act(async () => signOut());
        expect(hasSession()).toBe(false);
        expect(mocks.push).toHaveBeenCalledWith('/auth/login');
    });
});
