// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
    afterEach(() => { vi.unstubAllGlobals(); });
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

    type Service = typeof import('./ftisu.service').ftisuService;
    const mutations: [string, (service: Service) => Promise<unknown>][] = [
        ['register', service => service.register({ student_code: 'test-student' })],
        ['forgot-password', service => service.forgotPassword('test@example.com')],
        ['reset-password', service => service.resetPassword({ token: 'test-token', new_password: 'new-password', confirm_password: 'new-password' })],
        ['change-password', service => service.changePassword({ current_password: 'old-password', new_password: 'new-password', confirm_password: 'new-password' })],
    ];

    it.each(mutations)('rejects unsuccessful %s response envelopes', async (_, call) => {
        const post = vi.fn().mockResolvedValue({ success: false, message: 'Provider rejected the request' });
        vi.doMock('@/lib/api-instance', () => ({ clientApi: { post } }));
        const { ftisuService } = await import('./ftisu.service');
        await expect(call(ftisuService)).rejects.toThrow('Provider rejected the request');
    });

    it.each(mutations)('accepts successful %s response envelopes', async (_, call) => {
        const response = { success: true, message: 'Request accepted' };
        vi.doMock('@/lib/api-instance', () => ({ clientApi: { post: vi.fn().mockResolvedValue(response) } }));
        const { ftisuService } = await import('./ftisu.service');
        await expect(call(ftisuService)).resolves.toEqual(response);
    });

    it.each([
        ['/editor/project?tab=pdf', '/editor/project?tab=pdf'],
        ['https://evil.example', '/dashboard'],
        ['//evil.example', '/dashboard'],
        ['/\\evil.example', '/dashboard'],
        ['/%2fevil.example', '/dashboard'],
    ])('validates the OAuth return destination %s', async (next, expected) => {
        const assign = vi.fn();
        vi.stubGlobal('window', {
            location: { origin: 'http://localhost:5173', assign },
            dispatchEvent: vi.fn(),
        });
        const { ftisuService } = await import('./ftisu.service');
        ftisuService.start(next);
        const target = new URL(assign.mock.calls[0][0]);
        expect(target.pathname).toBe('/api/auth/ftisu/start');
        expect(target.searchParams.get('next')).toBe(expected);
    });
});
