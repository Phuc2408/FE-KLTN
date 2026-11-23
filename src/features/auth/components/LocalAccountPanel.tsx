'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { authService } from '../services/auth.service';
import { ftisuService } from '../services/ftisu.service';
import { PasswordCard } from './PasswordCard';
import { useT } from '@/lib/i18n';

type Status = { type: 'success' | 'error' | null; text: string };
const NO_STATUS: Status = { type: null, text: '' };

/** A LaTeX Studio account's password, and linking it to FTISU when FTISU sign-in is on. */
export function LocalAccountPanel({ email }: { email?: string | null }) {
    const { t } = useT();
    const [canLink, setCanLink] = useState(false);
    const [saving, setSaving] = useState(false);
    const [linking, setLinking] = useState(false);
    const [status, setStatus] = useState<Status>(NO_STATUS);
    const [linkStatus, setLinkStatus] = useState<Status>(NO_STATUS);
    useEffect(() => {
        let active = true;
        void ftisuService.config().then(config => { if (active) setCanLink(config.enabled); }).catch(() => undefined);
        return () => { active = false; };
    }, []);
    const link = async () => {
        setLinking(true);
        try { await ftisuService.link(); }
        catch (error) { setLinkStatus({ type: 'error', text: error instanceof Error ? error.message : t("Could not link FTISU.") }); setLinking(false); }
    };
    const changePassword = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        setSaving(true);
        setStatus(NO_STATUS);
        try {
            await authService.changePassword({ current_password: String(fields.get('current_password') || ''),
                new_password: String(fields.get('new_password') || ''), confirm_password: String(fields.get('confirm_password') || '') });
            form.reset();
            setStatus({ type: 'success', text: t("Password changed; your other sessions were signed out.") });
        } catch (error) { setStatus({ type: 'error', text: error instanceof Error ? error.message : t("Could not change the password.") }); }
        finally { setSaving(false); }
    };
    return (
        <PasswordCard
            description={t("At least 8 characters. Changing it signs you out on your other devices.")}
            onSubmit={(event) => void changePassword(event)}
            saving={saving}
            status={status}
            forgot={
                <Link href="/auth/forgot-password" className="text-[13px] font-medium text-brand hover:underline">{t("Forgot your current password?")}</Link>
            }
        >
            {canLink && (
                <>
                    <h3 className="text-sm font-semibold text-ink">{t("Link an FTISU account")}</h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">{t("Verify with FTISU using {email}. Your projects and access stay as they are. Once linked, you sign in with FTISU and this password stops working.", { email })}</p>
                    <Button type="button" size="sm" variant="secondary" className="mt-3" loading={linking} onClick={() => void link()}>{t("Link FTISU")}</Button>
                    <StatusMessage type={linkStatus.type} text={linkStatus.text} />
                </>
            )}
        </PasswordCard>
    );
}
