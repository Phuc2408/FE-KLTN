'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { ftisuService, type FtisuConfiguration } from '../services/ftisu.service';
import { useNextPath, withNext } from '../hooks/useNextPath';
import { safeInternalPath } from '@/lib/auth/session';

const errors: Record<string, string> = {
    FTISU_ACCESS_DENIED: 'You cancelled or declined the FTISU sign-in.',
    FTISU_STATE_INVALID: 'The sign-in session expired. Please try again.',
    FTISU_ACCOUNT_LINK_REQUIRED: 'This email already has a local account. Sign in to it, open Profile and choose Link FTISU to keep your projects.',
    FTISU_LINK_EMAIL_MISMATCH: 'Choose the FTISU account whose verified email matches your local account.',
    FTISU_NOT_CONFIGURED: 'FTISU sign-in is not available yet.',
    FTISU_UNAVAILABLE: 'FTISU is not responding. Please try again later.',
    FTISU_EMAIL_REQUIRED: 'The FTISU account needs a verified email.',
};

export function FtisuSignIn() {
    const next = useNextPath();
    const [config, setConfig] = useState<FtisuConfiguration | null>(null);
    const [error, setError] = useState('');
    useEffect(() => {
        let active = true;
        void ftisuService.config().then(value => {
            if (!active) return;
            setConfig(value);
            const code = new URL(window.location.href).searchParams.get('ftisu_error');
            if (code) setError(errors[code] || 'Could not finish signing in with FTISU. Please try again.');
        }).catch(() => { if (active) setError('Could not reach the FTISU sign-in service.'); });
        return () => { active = false; };
    }, []);
    if (!config) return error ? <p role="alert" className="mb-6 text-sm text-danger">{error}</p> : null;
    if (!config.enabled) return null;
    return <div className="mb-6 space-y-3 border-b border-line pb-6">
        <Button type="button" variant="secondary" fullWidth disabled={!config?.enabled}
            onClick={() => ftisuService.start(next)}>Continue with FTISU</Button>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {config?.directAuthEnabled && <Link href={withNext('/auth/ftisu/direct', safeInternalPath(next))} className="block text-center text-xs text-brand">Sign in or sign up with FTISU directly</Link>}
    </div>;
}
