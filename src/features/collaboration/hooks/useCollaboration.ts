'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HocuspocusProvider } from '@hocuspocus/provider';
import * as Y from 'yjs';
import { useAuthStore } from '@/stores/useAuthStore';
import { collaborationService } from '../services/collaboration.service';
import type {
    CodeMirrorCollaborationBinding,
    CollaborationPeer,
    CollaborationStatus,
    CollaborationUser,
} from '../types/collaboration.type';
import { msg, useT } from '@/lib/i18n';

const COLLABORATION_URL = process.env.NEXT_PUBLIC_COLLAB_URL?.trim() ?? '';
const USER_COLORS = [
    '#2563eb',
    '#7c3aed',
    '#db2777',
    '#dc2626',
    '#ea580c',
    '#059669',
    '#0891b2',
    '#4f46e5',
];

const hashString = (value: string) => {
    let hash = 0;
    for (let index = 0; index < value.length; index += 1) {
        hash = (hash * 31 + value.charCodeAt(index)) | 0;
    }
    return Math.abs(hash);
};

const withAlpha = (hex: string) => `${hex}33`;

const buildCurrentUser = (
    user: ReturnType<typeof useAuthStore.getState>['user'],
    fallbackId: string
): CollaborationUser => {
    const id = user?.id || fallbackId;
    const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim();
    const color = USER_COLORS[hashString(id) % USER_COLORS.length];

    return {
        id,
        name: fullName || user?.email || msg("Collaborator"),
        color,
        colorLight: withAlpha(color),
    };
};

const parsePeers = (
    states: Array<{ clientId: number; user?: Partial<CollaborationUser> }>,
    localClientId: number
): CollaborationPeer[] => {
    const seen = new Set<string>();

    return states.flatMap((state) => {
        const user = state.user;
        if (!user?.id || !user.name || !user.color || !user.colorLight || seen.has(user.id)) {
            return [];
        }

        seen.add(user.id);
        return [{
            clientId: state.clientId,
            id: user.id,
            name: user.name,
            color: user.color,
            colorLight: user.colorLight,
            isCurrentUser: state.clientId === localClientId,
        }];
    });
};

const waitForProviderAck = async (provider: HocuspocusProvider, timeoutMs = 5000) => {
    provider.flushPendingUpdates();
    const startedAt = Date.now();

    while (provider.hasUnsyncedChanges) {
        if (Date.now() - startedAt >= timeoutMs) {
            throw new Error(msg("Timed out waiting for realtime changes to sync."));
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
    }
};

export function useCollaboration(projectId: string, nodeId: string | null) {
    const { t } = useT();
    const user = useAuthStore((state) => state.user);
    const enabled = Boolean(COLLABORATION_URL && projectId && nodeId);
    const requestedRoom = enabled && nodeId ? `project:${projectId}:file:${nodeId}` : null;
    const providerRef = useRef<HocuspocusProvider | null>(null);
    const hasSyncedOnceRef = useRef(false);

    const [bindingState, setBindingState] = useState<{
        room: string;
        binding: CodeMirrorCollaborationBinding;
    } | null>(null);
    const [content, setContent] = useState('');
    const [status, setStatus] = useState<CollaborationStatus>(
        COLLABORATION_URL ? 'offline' : 'disabled'
    );
    const [peers, setPeers] = useState<CollaborationPeer[]>([]);
    const [readOnly, setReadOnly] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [hasSyncedOnce, setHasSyncedOnce] = useState(false);

    // Room changes intentionally reset the public state before subscribing to
    // a different external Y.Doc/provider instance.
    /* eslint-disable react-hooks/set-state-in-effect */
    useEffect(() => {
        if (!enabled || !nodeId || !requestedRoom) {
            providerRef.current = null;
            hasSyncedOnceRef.current = false;
            setHasSyncedOnce(false);
            setBindingState(null);
            setContent('');
            setPeers([]);
            setReadOnly(false);
            setError(null);
            setStatus(COLLABORATION_URL ? 'offline' : 'disabled');
            return;
        }

        let isActive = true;
        const document = new Y.Doc();
        const text = document.getText('content');
        const undoManager = new Y.UndoManager(text);
        const currentUser = buildCurrentUser(user, `anonymous-${document.clientID}`);

        setStatus('connecting');
        setError(null);
        setContent('');
        setPeers([]);
        setReadOnly(false);
        hasSyncedOnceRef.current = false;
        setHasSyncedOnce(false);

        const updateContent = () => {
            if (isActive) {
                setContent(text.toString());
            }
        };

        text.observe(updateContent);

        const provider = new HocuspocusProvider({
            url: COLLABORATION_URL,
            name: requestedRoom,
            document,
            token: async () => {
                const response = await collaborationService.getToken(projectId);
                if (response.user && isActive) {
                    const color = USER_COLORS[hashString(response.user.id) % USER_COLORS.length];
                    providerRef.current?.setAwarenessField('user', {
                        id: response.user.id,
                        name: response.user.name,
                        color,
                        colorLight: withAlpha(color),
                    } satisfies CollaborationUser);
                }
                return response.token;
            },
            onStatus: ({ status: nextStatus }) => {
                if (!isActive) {
                    return;
                }

                if (nextStatus === 'connecting') {
                    setStatus('connecting');
                } else if (nextStatus === 'connected') {
                    setStatus(hasSyncedOnceRef.current ? 'synced' : 'connected');
                } else {
                    setStatus((current) => current === 'unauthorized' ? current : 'offline');
                }
            },
            onAuthenticated: ({ scope }) => {
                if (isActive) {
                    setReadOnly(scope === 'readonly');
                }
            },
            onAuthenticationFailed: ({ reason }) => {
                if (isActive) {
                    setStatus('unauthorized');
                    setError(reason || t("You do not have access to this document."));
                }
            },
            onSynced: ({ state }) => {
                if (isActive && state) {
                    hasSyncedOnceRef.current = true;
                    setHasSyncedOnce(true);
                    setContent(text.toString());
                    setStatus('synced');
                }
            },
            onUnsyncedChanges: ({ number }) => {
                if (isActive && hasSyncedOnceRef.current) {
                    setStatus(number > 0 ? 'syncing' : 'synced');
                }
            },
            onAwarenessChange: ({ states }) => {
                if (isActive) {
                    setPeers(parsePeers(states, document.clientID));
                }
            },
            onDisconnect: () => {
                if (isActive) {
                    setStatus((current) => current === 'unauthorized' ? current : 'offline');
                }
            },
        });

        provider.setAwarenessField('user', currentUser);
        providerRef.current = provider;
        setBindingState({
            room: requestedRoom,
            binding: {
                text,
                awareness: provider.awareness!,
                undoManager,
            },
        });

        return () => {
            isActive = false;
            text.unobserve(updateContent);
            providerRef.current = null;
            provider.destroy();
            undoManager.destroy();
            document.destroy();
        };
    }, [enabled, nodeId, projectId, requestedRoom, user, t]);
    /* eslint-enable react-hooks/set-state-in-effect */

    const flush = useCallback(async () => {
        const provider = providerRef.current;
        if (!provider || !hasSyncedOnceRef.current) {
            throw new Error(t("The realtime document is not ready to sync."));
        }

        await waitForProviderAck(provider);
        return collaborationService.flushProject(projectId);
    }, [projectId, t]);

    const roomReady = Boolean(requestedRoom && bindingState?.room === requestedRoom);
    const binding = roomReady ? bindingState?.binding ?? null : null;
    const effectiveStatus: CollaborationStatus = enabled && !roomReady ? 'connecting' : status;
    const canEdit = roomReady && !readOnly && (status === 'synced' || status === 'syncing' || (
        status === 'offline' && hasSyncedOnce
    ));

    return useMemo(() => ({
        configured: Boolean(COLLABORATION_URL),
        enabled,
        binding,
        content: roomReady ? content : '',
        status: effectiveStatus,
        peers: roomReady ? peers : [],
        readOnly,
        canEdit,
        error: roomReady ? error : null,
        flush,
    }), [binding, canEdit, content, effectiveStatus, enabled, error, flush, peers, readOnly, roomReady]);
}
