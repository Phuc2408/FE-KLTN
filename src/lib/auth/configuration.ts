import axios from 'axios';
import { isMockEnabled } from '@/lib/mock/config';
import { msg } from '@/lib/i18n';

export interface AuthConfiguration {
    provider: 'local' | 'ftisu';
    local_client_id: string;
    uit_email_enabled: boolean;
}
let configuration: Promise<AuthConfiguration> | undefined;

/** Public configuration only; confidential client secrets never enter the FE. */
export function getAuthConfiguration(): Promise<AuthConfiguration> {
    if (isMockEnabled()) return Promise.resolve({ provider: 'local', local_client_id: 'aio-local', uit_email_enabled: false });
    configuration ??= axios.get<AuthConfiguration>(
        `${(process.env.NEXT_PUBLIC_API_URL || '/api').replace(/\/$/, '')}/auth/config`,
        { timeout: 20000, withCredentials: true },
    ).then(response => {
        const value = response.data;
        if (!['local', 'ftisu'].includes(value.provider) || !value.local_client_id) {
            throw new Error(msg("The sign-in configuration is invalid."));
        }
        return value;
    }).catch(error => { configuration = undefined; throw error; });
    return configuration;
}
