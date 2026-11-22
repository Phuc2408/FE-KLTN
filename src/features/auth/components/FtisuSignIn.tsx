'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { ftisuService, type FtisuConfiguration } from '../services/ftisu.service';
import { useNextPath, withNext } from '../hooks/useNextPath';
import { safeInternalPath } from '@/lib/auth/session';
import { msg, useT } from '@/lib/i18n';

const errors: Record<string, string> = {
    FTISU_ACCESS_DENIED: msg("You cancelled or declined the FTISU sign-in."),
    FTISU_STATE_INVALID: msg("The sign-in session expired. Please try again."),
    FTISU_ACCOUNT_LINK_REQUIRED: msg("This email already has a local account. Sign in to it, open Profile and choose Link FTISU to keep your projects."),
    FTISU_LINK_EMAIL_MISMATCH: msg("Choose the FTISU account whose verified email matches your local account."),
    FTISU_NOT_CONFIGURED: msg("FTISU sign-in is not available yet."),
    FTISU_UNAVAILABLE: msg("FTISU is not responding. Please try again later."),
    FTISU_EMAIL_REQUIRED: msg("The FTISU account needs a verified email."),
};

export function FtisuSignIn() {
    const { t } = useT();
    const next = useNextPath();
    const [config, setConfig] = useState<FtisuConfiguration | null>(null);
    const [error, setError] = useState('');
    useEffect(() => {
        let active = true;
        void ftisuService.config().then(value => {
            if (!active) return;
            setConfig(value);
            const code = new URL(window.location.href).searchParams.get('ftisu_error');
            if (code) setError(errors[code] || t("Could not finish signing in with FTISU. Please try again."));
        }).catch(() => { if (active) setError(t("Could not reach the FTISU sign-in service.")); });
        return () => { active = false; };
    }, [t]);
    if (!config) return error ? <p role="alert" className="mb-6 text-sm text-danger">{t(error)}</p> : null;
    if (!config.enabled) return null;
    return <div className="mb-6 space-y-3 border-b border-line pb-6">
        <Button type="button" variant="secondary" fullWidth disabled={!config?.enabled}
            onClick={() => ftisuService.start(next)}>{t("Continue with FTISU")}</Button>
        {error && <p role="alert" className="text-sm text-danger">{t(error)}</p>}
        {config?.directAuthEnabled && <Link href={withNext('/auth/ftisu/direct', safeInternalPath(next))} className="block text-center text-xs text-brand">{t("Sign in or sign up with FTISU directly")}</Link>}
    </div>;
}
