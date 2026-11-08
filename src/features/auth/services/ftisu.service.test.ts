// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, hasSession, isFtisuSession, markFtisuSession, safeInternalPath, storeSession } from '@/lib/auth/session';

describe('FTISU browser session', () => {
    beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
    it('stores only a provider hint, replacing old local credentials', () => {
        storeSession({ accessToken: 'local-access', refreshToken: 'local-refresh' }, true);
        markFtisuSession();
        expect(hasSession()).toBe(true);
        expect(isFtisuSession()).toBe(true);
        expect(localStorage.getItem('access_token')).toBeNull();
        expect(localStorage.getItem('refresh_token')).toBeNull();
        expect(sessionStorage.getItem('access_token')).toBeNull();
        clearSession();
        expect(hasSession()).toBe(false);
    });
    it('can switch back to local sessions without retaining the FTISU hint', () => {
        markFtisuSession();
        storeSession({ accessToken: 'local-access', refreshToken: 'local-refresh' }, false);
        expect(isFtisuSession()).toBe(false);
        expect(hasSession()).toBe(true);
    });
    it.each(['/\\evil.example', '//evil.example', '/%5cevil', '/\nunsafe'])(
        'rejects an unsafe redirect %s', value => expect(safeInternalPath(value)).toBe('/dashboard'));
});

describe('FTISU client contract', () => {
    beforeEach(() => {
        localStorage.clear(); sessionStorage.clear();
        vi.resetModules();
    });
    it('does not store upstream tokens when completing sign-in', async () => {
        const get = vi.fn().mockResolvedValue({ success: true, data: { id: 'mapped-user', role: 'user', authProvider: 'ftisu' } });
        vi.doMock('@/lib/api-instance', () => ({ clientApi: { get } }));
        const { ftisuService } = await import('./ftisu.service');
        const user = await ftisuService.complete();
        expect(user.id).toBe('mapped-user');
        expect(get).toHaveBeenCalledWith('/auth/ftisu/session');
        expect(localStorage.getItem('auth_provider')).toBe('ftisu');
        expect(localStorage.getItem('access_token')).toBeNull();
    });
});
