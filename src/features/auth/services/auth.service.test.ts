import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authService } from './auth.service';
import { clientApi } from '@/lib/api-instance';
import { getAuthConfiguration } from '@/lib/auth/configuration';
import { clearSession, markLocalSession } from '@/lib/auth/session';

vi.mock('@/lib/api-instance', () => ({clientApi:{post:vi.fn(),get:vi.fn()}}));
vi.mock('@/lib/auth/configuration', () => ({getAuthConfiguration:vi.fn()}));

describe('FTISU-compatible browser authentication calls', () => {
    beforeEach(() => {
        clearSession(); vi.clearAllMocks();
        vi.mocked(getAuthConfiguration).mockResolvedValue({provider:'local',local_client_id:'registered-public-client',uit_email_enabled:false});
    });
    it('uses the registered client and canonical fields, keeping remember outside the JSON schema', async () => {
        await authService.login({email:'student@example.com',password:'test-password'},true);
        expect(clientApi.post).toHaveBeenCalledWith('/v1/auth/login',{
            client_id:'registered-public-client',email:'student@example.com',password:'test-password'},
            {headers:{'x-aio-remember':'true'}});
        expect(localStorage.getItem('access_token')).toBeNull();
        expect(sessionStorage.getItem('refresh_token')).toBeNull();
    });
    it('uses exact reset-password field names and the cookie logout endpoint', async () => {
        const input = {token:'one-use-token',new_password:'new-password',confirm_password:'new-password'};
        await authService.resetPassword(input);
        expect(clientApi.post).toHaveBeenCalledWith('/v1/auth/reset-password',input);
        markLocalSession(); await authService.logout();
        expect(clientApi.post).toHaveBeenLastCalledWith('/auth/local/logout');
    });
    it('refuses local credentials when FTISU is the primary provider', async () => {
        vi.mocked(getAuthConfiguration).mockResolvedValue({provider:'ftisu',local_client_id:'registered-public-client',uit_email_enabled:false});
        await expect(authService.login({email:'student@example.com',password:'not-sent'})).rejects.toThrow('FTISU');
        expect(clientApi.post).not.toHaveBeenCalled();
    });
});
