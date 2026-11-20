'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ftisuService } from '../services/ftisu.service';
import { useAuthStore } from '@/stores/useAuthStore';
import { safeInternalPath } from '@/lib/auth/session';
import { useNextPath, withNext } from '../hooks/useNextPath';

export function FtisuDirectForm() {
    const next = safeInternalPath(useNextPath());
    const [enabled, setEnabled] = useState(false);
    const [register, setRegister] = useState(false);
    const [personal, setPersonal] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const setUser = useAuthStore(state => state.setUser);
    useEffect(() => {
        void ftisuService.config().then(config => {
            setEnabled(config.directAuthEnabled);
            if (!config.directAuthEnabled) setMessage('Direct sign-in and sign-up are not enabled. Use Continue with FTISU instead.');
        }).catch(() => setMessage('Could not reach FTISU.'));
    }, []);
    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string, string>;
        setBusy(true);
        setMessage('');
        try {
            if (register) {
                await ftisuService.register(values);
                setMessage('FTISU received your sign-up. Check your email and complete the verification or approval on FTISU.');
            } else {
                const user = await ftisuService.login({ email: values.email, password: values.password });
                setUser(user);
                window.location.assign(next);
            }
        } catch (error) {
            setMessage(typeof error === 'object' && error && 'message' in error ? String(error.message) : 'The FTISU request did not complete.');
        } finally { setBusy(false); }
    };
    return <div className="rounded-xl border border-line bg-surface p-6">
        <h1 className="text-xl font-bold">{register ? 'Create an FTISU student account' : 'Sign in to FTISU directly'}</h1>
        <p className="my-3 text-sm text-ink-muted">For internal applications that FTISU has authorised.</p>
        {enabled && <form onSubmit={submit} className="space-y-3">
            {register ? <>
                <Input label="Student ID" name="student_code" required />
                <Input label="Full name" name="full_name" required />
                <label className="block text-sm">Email type<select name="email_kind" className="ml-2 rounded border border-line p-2" onChange={event => setPersonal(event.target.value === 'PERSONAL')}>
                    <option value="UIT">UIT student email</option><option value="PERSONAL">Personal email</option>
                </select></label>
                {personal && <Input label="Personal email" type="email" name="personal_email" required />}
            </> : <Input label="Email FTISU" name="email" type="email" autoComplete="email" required />}
            <Input label="Password" name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : undefined} />
            {register && <Input label="Confirm password" name="confirm_password" type="password" autoComplete="new-password" minLength={8} required />}
            <Button type="submit" loading={busy} fullWidth>{register ? 'Sign up with FTISU' : 'Sign in with FTISU'}</Button>
            <Button type="button" variant="secondary" fullWidth onClick={() => setRegister(!register)}>{register ? 'I already have an account' : 'Create an FTISU account'}</Button>
        </form>}
        {message && <p role="status" className="my-3 text-sm">{message}</p>}
        <Link href={withNext('/auth/login', next)} className="mt-4 block text-brand underline">Back to sign in</Link>
    </div>;
}
