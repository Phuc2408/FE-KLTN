import type { Awareness } from 'y-protocols/awareness';
import type * as Y from 'yjs';

export type CollaborationStatus =
    | 'disabled'
    | 'connecting'
    | 'connected'
    | 'syncing'
    | 'synced'
    | 'offline'
    | 'unauthorized'
    | 'error';

export interface CollaborationUser {
    id: string;
    name: string;
    color: string;
    colorLight: string;
}

export interface CollaborationPeer extends CollaborationUser {
    clientId: number;
    isCurrentUser: boolean;
}

export interface CollaborationTokenResponse {
    token: string;
    expiresAt?: string;
    user?: {
        id: string;
        name: string;
    };
}

export interface CollaborationFlushResponse {
    revision: number;
}

export interface CodeMirrorCollaborationBinding {
    text: Y.Text;
    awareness: Awareness;
    undoManager: Y.UndoManager;
}
