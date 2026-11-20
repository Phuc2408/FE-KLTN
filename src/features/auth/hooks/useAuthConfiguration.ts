'use client';
import { useEffect, useState } from 'react';
import { getAuthConfiguration, type AuthConfiguration } from '@/lib/auth/configuration';

export function useAuthConfiguration() {
    const [configuration, setConfiguration] = useState<AuthConfiguration | null>(null);
    const [error, setError] = useState('');
    useEffect(() => {
        let active = true;
        void getAuthConfiguration().then(value => { if (active) setConfiguration(value); })
            .catch(() => { if (active) setError('Could not reach the sign-in service. Please try again.'); });
        return () => { active = false; };
    }, []);
    return { configuration, error };
}
