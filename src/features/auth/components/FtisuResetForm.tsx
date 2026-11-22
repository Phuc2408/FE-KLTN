'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ftisuService } from '../services/ftisu.service';
import { useT } from '@/lib/i18n';

export function FtisuResetForm({ token }: { token: string }) {
    const { t } = useT();
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    return <form className="space-y-4 rounded-xl border border-line bg-surface p-6" onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const new_password = String(data.get('new_password') || '');
        const confirm_password = String(data.get('confirm_password') || '');
        if (new_password !== confirm_password) { setMessage(t("The passwords do not match.")); return; }
        setBusy(true);
        try {
            await ftisuService.resetPassword({ token, new_password, confirm_password });
            form.reset();
            setMessage(t("Your FTISU password was reset. Please sign in again."));
        } catch { setMessage(t("Could not reset the password. The link may have expired or already been used.")); }
        finally { setBusy(false); }
    }}>
        <h1 className="text-xl font-bold">{t("Reset your FTISU password")}</h1>
        <Input label={t("New password")} name="new_password" type="password" autoComplete="new-password" minLength={8} required />
        <Input label={t("Confirm the new password")} name="confirm_password" type="password" autoComplete="new-password" minLength={8} required />
        <Button type="submit" loading={busy} disabled={!token}>{t("Reset the FTISU password")}</Button>
        {message && <p role="status">{t(message)}</p>}
        <Link href="/auth/login" className="block text-brand underline">{t("Back to sign in")}</Link>
    </form>;
}
