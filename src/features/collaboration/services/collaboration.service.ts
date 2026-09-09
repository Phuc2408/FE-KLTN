import { clientApi } from '@/lib/api-instance';
import type {
    CollaborationFlushResponse,
    CollaborationTokenResponse,
} from '../types/collaboration.type';

export const collaborationService = {
    getToken: (projectId: string) => {
        return clientApi.post<void, CollaborationTokenResponse>(
            `/projects/${projectId}/collaboration-token`
        );
    },

    /**
     * Makes the collaboration backend materialize the latest Yjs state as
     * plain LaTeX before the existing compile pipeline reads the project.
     */
    flushProject: (projectId: string) => {
        return clientApi.post<void, CollaborationFlushResponse>(
            `/projects/${projectId}/collaboration/flush`
        );
    },
};
