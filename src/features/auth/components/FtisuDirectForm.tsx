'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, type SelectOption } from '@/components/ui/Select';
import { ftisuService } from '../services/ftisu.service';
import { useAuthStore } from '@/stores/useAuthStore';
import { safeInternalPath } from '@/lib/auth/session';
import { useNextPath, withNext } from '../hooks/useNextPath';
import { msg, useT } from '@/lib/i18n';

const EMAIL_KINDS: SelectOption<'UIT' | 'PERSONAL'>[] = [
    { value: 'UIT', label: msg("UIT student email") },
    { value: 'PERSONAL', label: msg("Personal email") },
];

export function FtisuDirectForm() {
    const { t } = useT();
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
            if (!config.directAuthEnabled) setMessage(t("Direct sign-in and sign-up are not enabled. Use Continue with FTISU instead."));
        }).catch(() => setMessage(t("Could not reach FTISU.")));
    }, [t]);
    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string, string>;
        setBusy(true);
        setMessage('');
        try {
            if (register) {
                await ftisuService.register(values);
                setMessage(t("FTISU received your sign-up. Check your email and complete the verification or approval on FTISU."));
            } else {
                const user = await ftisuService.login({ email: values.email, password: values.password });
                setUser(user);
                window.location.assign(next);
            }
        } catch (error) {
            setMessage(typeof error === 'object' && error && 'message' in error ? String(error.message) : t("The FTISU request did not complete."));
        } finally { setBusy(false); }
    };
    return <div className="rounded-xl border border-line bg-surface p-6">
        <h1 className="text-xl font-bold">{register ? t("Create an FTISU student account") : t("Sign in to FTISU directly")}</h1>
        <p className="my-3 text-sm text-ink-muted">{t("For internal applications that FTISU has authorised.")}</p>
        {enabled && <form onSubmit={submit} className="space-y-3">
            {register ? <>
                <Input label={t("Student ID")} name="student_code" required />
                <Input label={t("Full name")} name="full_name" required />
                <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-semibold text-ink-muted" aria-hidden>{t("Email type")}</span>
                    <Select name="email_kind" value={personal ? 'PERSONAL' : 'UIT'} onChange={kind => setPersonal(kind === 'PERSONAL')} options={EMAIL_KINDS.map((option) => ({ ...option, label: t(option.label) }))} label={t("Email type")} size="xl" />
                </div>
                {personal && <Input label={t("Personal email")} type="email" name="personal_email" required />}
            </> : <Input label={t("Email FTISU")} name="email" type="email" autoComplete="email" required />}
            <Input label={t("Password")} name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : undefined} />
            {register && <Input label={t("Confirm password")} name="confirm_password" type="password" autoComplete="new-password" minLength={8} required />}
            <Button type="submit" loading={busy} fullWidth>{register ? t("Sign up with FTISU") : t("Sign in with FTISU")}</Button>
            <Button type="button" variant="secondary" fullWidth onClick={() => setRegister(!register)}>{register ? t("I already have an account") : t("Create an FTISU account")}</Button>
        </form>}
        {message && <p role="status" className="my-3 text-sm">{t(message)}</p>}
        <Link href={withNext('/auth/login', next)} className="mt-4 block text-brand underline">{t("Back to sign in")}</Link>
    </div>;
}
