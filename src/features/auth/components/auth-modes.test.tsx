import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthConfiguration } from '../hooks/useAuthConfiguration';
import { ftisuService } from '../services/ftisu.service';
import { authService } from '../services/auth.service';
import LoginForm from './LoginForm';
import ForgotPasswordForm from './ForgotPasswordForm';

vi.mock('../hooks/useAuthConfiguration', () => ({ useAuthConfiguration: vi.fn() }));
vi.mock('../hooks/useNextPath', () => ({ useNextPath: () => null, withNext: (path: string) => path }));
vi.mock('../services/ftisu.service', () => ({ ftisuService: {
    config: vi.fn(), start: vi.fn(), forgotPassword: vi.fn(),
} }));
vi.mock('../services/auth.service', () => ({ authService: { forgotPassword: vi.fn() } }));

describe('local and FTISU sign-in modes', () => {
    let root: Root, container: HTMLDivElement;
    const mode = (provider: 'local' | 'ftisu') => {
        vi.mocked(useAuthConfiguration).mockReturnValue({
            configuration: { provider, local_client_id: 'aio-local', uit_email_enabled: false }, error: '',
        });
        vi.mocked(ftisuService.config).mockResolvedValue({
            enabled: provider === 'ftisu', directAuthEnabled: false, issuer: 'https://lms.ftisu.vn',
            redirectUri: 'https://latex.example.test/api/auth/ftisu/callback', accountUrl: 'https://lms.ftisu.vn/dashboard',
        });
    };
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });
    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    it('shows the local email/password form without a disabled FTISU button', async () => {
        mode('local');
        await act(async () => root.render(<LoginForm />));
        expect(container.querySelector('input[name="email"]')).not.toBeNull();
        expect(container.querySelector('input[name="password"]')).not.toBeNull();
        expect(container.textContent).not.toContain('Continue with FTISU');
        expect(container.textContent).not.toContain('FTISU sign-in is not available yet');
    });

    it('uses the FTISU sign-in button without accepting local passwords in FTISU mode', async () => {
        mode('ftisu');
        await act(async () => root.render(<LoginForm />));
        expect(container.querySelector('input[name="email"]')).toBeNull();
        expect(container.querySelector('input[name="password"]')).toBeNull();
        const button = Array.from(container.querySelectorAll('button'))
            .find(item => item.textContent === 'Continue with FTISU')!;
        expect(button.disabled).toBe(false);
        await act(async () => button.click());
        expect(ftisuService.start).toHaveBeenCalledWith(null);
    });

    it.each(['local', 'ftisu'] as const)('sends password recovery only to the selected %s provider', async provider => {
        mode(provider);
        vi.mocked(authService.forgotPassword).mockResolvedValue({ message: 'Accepted' });
        vi.mocked(ftisuService.forgotPassword).mockResolvedValue({ success: true, data: undefined, message: 'Accepted' });
        await act(async () => root.render(<ForgotPasswordForm />));
        expect(container.querySelector('select[aria-label="Account type"]')).toBeNull();
        const field = container.querySelector<HTMLInputElement>('input[name="email"]')!;
        await act(async () => {
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, 'student@example.com');
            field.dispatchEvent(new Event('input', { bubbles: true }));
        });
        await act(async () => container.querySelector('form')!
            .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
        if (provider === 'local') {
            expect(authService.forgotPassword).toHaveBeenCalledWith({ email: 'student@example.com' });
            expect(ftisuService.forgotPassword).not.toHaveBeenCalled();
        } else {
            expect(ftisuService.forgotPassword).toHaveBeenCalledWith('student@example.com');
            expect(authService.forgotPassword).not.toHaveBeenCalled();
        }
    });
});
