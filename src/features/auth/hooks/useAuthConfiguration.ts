'use client';
import { useEffect, useState } from 'react';
import { getAuthConfiguration, type AuthConfiguration } from '@/lib/auth/configuration';
import { useT } from '@/lib/i18n';

export function useAuthConfiguration() {
    const { t } = useT();
    const [configuration, setConfiguration] = useState<AuthConfiguration | null>(null);
    const [error, setError] = useState('');
    useEffect(() => {
        let active = true;
        void getAuthConfiguration().then(value => { if (active) setConfiguration(value); })
            .catch(() => { if (active) setError(t("Could not reach the sign-in service. Please try again.")); });
        return () => { active = false; };
    }, [t]);
    return { configuration, error };
}
