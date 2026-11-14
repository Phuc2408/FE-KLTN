import type { PaperComment } from '../types/conference.type';
import { orderComments } from './paper';

function rootOf(comment: PaperComment, byId: Map<string, PaperComment>): PaperComment {
    const seen = new Set<string>();
    let root = comment;
    while (root.parentId && !seen.has(root.id)) {
        seen.add(root.id);
        const parent = byId.get(root.parentId);
        if (!parent || parent.versionId !== comment.versionId) break;
        if (seen.has(parent.id)) return comment; // Keep malformed legacy conversations visible.
        root = parent;
    }
    return root;
}

export function commentRootId(comments: PaperComment[], id: string | null): string | null {
    const byId = new Map(comments.map((comment) => [comment.id, comment]));
    const comment = id ? byId.get(id) : undefined;
    return comment ? rootOf(comment, byId).id : null;
}

export function commentThreads(comments: PaperComment[]): { root: PaperComment; replies: PaperComment[] }[] {
    const byId = new Map(comments.map((comment) => [comment.id, comment]));
    const groups = new Map<string, { root: PaperComment; replies: PaperComment[] }>();
    for (const comment of orderComments(comments)) {
        const root = rootOf(comment, byId);
        const thread = groups.get(root.id) ?? { root, replies: [] };
        if (comment.id !== root.id) thread.replies.push(comment);
        groups.set(root.id, thread);
    }
    const rank = new Map(
        orderComments([...groups.values()].map((thread) => thread.root)).map((comment, index) => [comment.id, index]),
    );
    return [...groups.values()]
        .sort((a, b) => (rank.get(a.root.id) ?? 0) - (rank.get(b.root.id) ?? 0))
        .map((thread) => ({
            ...thread,
            replies: thread.replies.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)),
        }));
}
