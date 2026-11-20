'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { ftisuService } from '../services/ftisu.service';

export function FtisuAccountPanel({ roles }: { roles: string[] }) {
    const [accountUrl, setAccountUrl] = useState<string | null>(null);
    useEffect(() => {
        let active = true;
        void ftisuService.config().then(config => {
            const url = new URL(config.accountUrl);
            const issuer = new URL(config.issuer);
            if (active && url.origin === issuer.origin && !url.username && !url.password &&
                (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))) {
                setAccountUrl(url.href);
            }
        }).catch(() => undefined);
        return () => { active = false; };
    }, []);
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: 'success' | 'error' | null; text: string }>({ type: null, text: '' });
    const verify = async () => {
        setLoading(true);
        try {
            const result = await ftisuService.verify();
            setStatus({ type: result.data?.active ? 'success' : 'error', text: result.data?.active ? 'The FTISU session is active.' : 'The FTISU session has expired.' });
        } catch { setStatus({ type: 'error', text: 'Could not check the FTISU session.' }); }
        finally { setLoading(false); }
    };
    const changePassword = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const values = new FormData(form);
        const current_password = String(values.get('current_password') || '');
        const new_password = String(values.get('new_password') || '');
        const confirm_password = String(values.get('confirm_password') || '');
        if (new_password !== confirm_password) { setStatus({ type: 'error', text: 'The passwords do not match.' }); return; }
        setLoading(true);
        try {
            await ftisuService.changePassword({ current_password, new_password, confirm_password });
            form.reset();
            setStatus({ type: 'success', text: 'Your FTISU password was changed and your other FTISU sessions were signed out.' });
        } catch (error) {
            setStatus({ type: 'error', text: typeof error === 'object' && error && 'message' in error ? String(error.message) : 'Could not change the FTISU password.' });
        } finally { setLoading(false); }
    };
    return <section className="mt-6 rounded-xl border border-line-strong bg-surface p-5 sm:p-7">
        <h2 className="text-lg font-semibold">FTISU account</h2>
        <p className="mt-2 text-sm text-ink-muted">Roles: {roles.join(', ') || 'none'}. Your name and email are synced from FTISU LMS.</p>
        <div className="my-4 flex flex-wrap gap-3">
            <Button type="button" variant="secondary" loading={loading} onClick={() => void verify()}>Check the FTISU session</Button>
            {accountUrl && <a href={accountUrl} target="_blank" rel="noreferrer" className="self-center text-sm text-brand underline">Open FTISU LMS</a>}
        </div>
        <form onSubmit={changePassword} className="max-w-lg space-y-3">
            <h3 className="font-semibold">Change the FTISU password</h3>
            <Input name="current_password" label="Current password" type="password" autoComplete="current-password" required />
            <Input name="new_password" label="New password" type="password" autoComplete="new-password" minLength={8} required />
            <Input name="confirm_password" label="Confirm the new password" type="password" autoComplete="new-password" minLength={8} required />
            <Button type="submit" loading={loading}>Change the FTISU password</Button>
        </form>
        <StatusMessage type={status.type} text={status.text} />
    </section>;
}
