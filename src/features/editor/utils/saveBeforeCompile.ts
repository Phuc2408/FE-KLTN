import { editorService } from '../services/editor.service';
import type { FileContentResponse } from '../types/editor.type';
import { msg } from '@/lib/i18n';

/** Never compile an older server copy after a failed or unconfirmed save. */
export async function saveBeforeCompile(
    projectId: string,
    file: FileContentResponse | null,
    content: string,
    flush?: () => Promise<unknown>,
    signal?: AbortSignal,
) {
    signal?.throwIfAborted();
    if (flush) {
        await flush();
    } else if (file) {
        // The opened snapshot may be older than an autosave. Reverting to that
        // snapshot still needs saving if the server now contains a later edit.
        if (content === file.content) {
            const current = await editorService.getFileContent(projectId, file.nodeId);
            signal?.throwIfAborted();
            if (current.content === content) return;
        }
        await editorService.updateFileContent(projectId, file.nodeId, content);
        for (let attempt = 0; attempt < 5; attempt += 1) {
            signal?.throwIfAborted();
            const latest = await editorService.getFileContent(projectId, file.nodeId);
            if (latest.content === content) return;
            if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, 250));
        }
        throw new Error(msg("Could not confirm the content was saved. Wait for it to sync, then try again."));
    }
    signal?.throwIfAborted();
}
