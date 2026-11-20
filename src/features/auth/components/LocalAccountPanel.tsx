'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { authService } from '../services/auth.service';
import { ftisuService } from '../services/ftisu.service';

export function LocalAccountPanel({ email }: { email?: string | null }) {
    const [canLink, setCanLink] = useState(false);
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: 'success' | 'error' | null; text: string }>({ type: null, text: '' });
    useEffect(() => {
        let active = true;
        void ftisuService.config().then(config => { if (active) setCanLink(config.enabled); }).catch(() => undefined);
        return () => { active = false; };
    }, []);
    const link = async () => {
        setLoading(true);
        try { await ftisuService.link(); }
        catch (error) { setStatus({ type: 'error', text: error instanceof Error ? error.message : 'Could not link FTISU.' }); setLoading(false); }
    };
    const changePassword = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        setLoading(true);
        try {
            await authService.changePassword({ current_password: String(fields.get('current_password') || ''),
                new_password: String(fields.get('new_password') || ''), confirm_password: String(fields.get('confirm_password') || '') });
            form.reset();
            setStatus({ type: 'success', text: 'Password changed; your other sessions were signed out.' });
        } catch (error) { setStatus({ type: 'error', text: error instanceof Error ? error.message : 'Could not change the password.' }); }
        finally { setLoading(false); }
    };
    return <section className="mt-6 space-y-6 rounded-xl border border-line-strong bg-surface p-5 sm:p-7">
        {canLink && <div className="space-y-3">
            <h2 className="text-lg font-semibold">Link an FTISU account</h2>
            <p className="text-sm text-ink-muted">Verify with FTISU using {email}. Your projects and access stay as they are. Once linked, you sign in with FTISU and your local password stops working.</p>
            <Button type="button" variant="secondary" loading={loading} onClick={() => void link()}>Link FTISU</Button>
        </div>}
        <form onSubmit={changePassword} className="max-w-lg space-y-3">
            <h2 className="text-lg font-semibold">Change password</h2>
            <Input name="current_password" label="Current password" type="password" autoComplete="current-password" required />
            <Input name="new_password" label="New password" type="password" autoComplete="new-password" minLength={8} required />
            <Input name="confirm_password" label="Confirm the new password" type="password" autoComplete="new-password" minLength={8} required />
            <Button type="submit" loading={loading}>Change password</Button>
        </form>
        <StatusMessage type={status.type} text={status.text} />
    </section>;
}
