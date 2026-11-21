'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { ftisuService } from '../services/ftisu.service';
import { PasswordCard } from './PasswordCard';

type Status = { type: 'success' | 'error' | null; text: string };
const NO_STATUS: Status = { type: null, text: '' };

/** An FTISU account's password, which FTISU keeps, and the FTISU session behind this sign-in. */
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
    const [saving, setSaving] = useState(false);
    const [checking, setChecking] = useState(false);
    const [status, setStatus] = useState<Status>(NO_STATUS);
    const [sessionStatus, setSessionStatus] = useState<Status>(NO_STATUS);
    const verify = async () => {
        setChecking(true);
        try {
            const result = await ftisuService.verify();
            setSessionStatus({ type: result.data?.active ? 'success' : 'error', text: result.data?.active ? 'The FTISU session is active.' : 'The FTISU session has expired.' });
        } catch { setSessionStatus({ type: 'error', text: 'Could not check the FTISU session.' }); }
        finally { setChecking(false); }
    };
    const changePassword = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const values = new FormData(form);
        const current_password = String(values.get('current_password') || '');
        const new_password = String(values.get('new_password') || '');
        const confirm_password = String(values.get('confirm_password') || '');
        if (new_password !== confirm_password) { setStatus({ type: 'error', text: 'The passwords do not match.' }); return; }
        setSaving(true);
        setStatus(NO_STATUS);
        try {
            await ftisuService.changePassword({ current_password, new_password, confirm_password });
            form.reset();
            setStatus({ type: 'success', text: 'Your FTISU password was changed and your other FTISU sessions were signed out.' });
        } catch (error) {
            setStatus({ type: 'error', text: typeof error === 'object' && error && 'message' in error ? String(error.message) : 'Could not change the FTISU password.' });
        } finally { setSaving(false); }
    };
    return (
        <PasswordCard
            title="FTISU password"
            description="You sign in with FTISU, so this changes your FTISU LMS password and signs you out of FTISU on your other devices."
            onSubmit={(event) => void changePassword(event)}
            saving={saving}
            status={status}
            submitLabel="Change the FTISU password"
            forgot={accountUrl && (
                <a href={accountUrl} target="_blank" rel="noreferrer" className="text-[13px] font-medium text-brand hover:underline">
                    Forgot it? Reset it in FTISU LMS
                </a>
            )}
        >
            <h3 className="text-sm font-semibold text-ink">FTISU account</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">Roles: {roles.join(', ') || 'none'}. Your name and email are synced from FTISU LMS.</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button type="button" size="sm" variant="secondary" loading={checking} onClick={() => void verify()}>Check the FTISU session</Button>
                {accountUrl && <a href={accountUrl} target="_blank" rel="noreferrer" className="text-[13px] font-medium text-brand hover:underline">Open FTISU LMS</a>}
            </div>
            <StatusMessage type={sessionStatus.type} text={sessionStatus.text} />
        </PasswordCard>
    );
}
