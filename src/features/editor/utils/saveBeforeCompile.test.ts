import { beforeEach, describe, expect, it, vi } from 'vitest';
import { editorService } from '../services/editor.service';
import { saveBeforeCompile } from './saveBeforeCompile';

vi.mock('../services/editor.service', () => ({ editorService: {
    updateFileContent: vi.fn(), getFileContent: vi.fn(),
} }));
const file = { nodeId: 'chapter', fileName: 'chapter.tex', content: 'old', pdfUrl: '', lastError: '' };

describe('saving the source before a document scan', () => {
    beforeEach(() => vi.resetAllMocks());

    it('waits for the saved chapter content to be visible to the compiler', async () => {
        vi.mocked(editorService.getFileContent)
            .mockResolvedValueOnce(file)
            .mockResolvedValueOnce({ ...file, content: 'new' });
        await saveBeforeCompile('project', file, 'new');
        expect(editorService.updateFileContent).toHaveBeenCalledWith('project', 'chapter', 'new');
        expect(editorService.getFileContent).toHaveBeenCalledTimes(2);
    });

    it('propagates a failed save rather than compiling an older copy', async () => {
        vi.mocked(editorService.updateFileContent).mockRejectedValue(new Error('save unavailable'));
        await expect(saveBeforeCompile('project', file, 'new')).rejects.toThrow('save unavailable');
        expect(editorService.getFileContent).not.toHaveBeenCalled();
    });

    it('stops if a save cannot be confirmed', async () => {
        vi.mocked(editorService.getFileContent).mockResolvedValue(file);
        await expect(saveBeforeCompile('project', file, 'new')).rejects.toThrow('Could not confirm');
        expect(editorService.getFileContent).toHaveBeenCalledTimes(5);
    });

    it('waits for collaboration flush and propagates its errors', async () => {
        const flush = vi.fn().mockRejectedValue(new Error('not synced'));
        await expect(saveBeforeCompile('project', file, 'new', flush)).rejects.toThrow('not synced');
        expect(flush).toHaveBeenCalledOnce();
        expect(editorService.updateFileContent).not.toHaveBeenCalled();
    });

    it('saves a revert to the opened snapshot when the server has a later autosave', async () => {
        vi.mocked(editorService.getFileContent)
            .mockResolvedValueOnce({ ...file, content: 'autosaved broken edit' })
            .mockResolvedValueOnce(file);
        await saveBeforeCompile('project', file, 'old');
        expect(editorService.updateFileContent).toHaveBeenCalledWith('project', 'chapter', 'old');
        expect(editorService.getFileContent).toHaveBeenCalledTimes(2);
    });

    it('avoids an unnecessary write after confirming unchanged server content', async () => {
        vi.mocked(editorService.getFileContent).mockResolvedValue(file);
        await saveBeforeCompile('project', file, 'old');
        expect(editorService.getFileContent).toHaveBeenCalledWith('project', 'chapter');
        expect(editorService.updateFileContent).not.toHaveBeenCalled();
    });

    it('does not save after cancellation', async () => {
        const controller = new AbortController();
        controller.abort();
        await expect(saveBeforeCompile('project', file, 'new', undefined, controller.signal)).rejects.toThrow();
        expect(editorService.updateFileContent).not.toHaveBeenCalled();
    });
});
