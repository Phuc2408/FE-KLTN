import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conferenceService } from '@/features/conferences/services/conference.service';
import type { PaperStatus } from '@/features/conferences/types/conference.type';
import { useAuthStore } from '@/stores/useAuthStore';
import { projectService } from '../services/project.service';
import { useDashboard } from './useDashboard';

vi.mock('@/lib/api-instance', () => ({ clientApi: { get: () => Promise.resolve({ data: null }) } }));
vi.mock('@/features/auth/hooks/useSignOut', () => ({ useSignOut: () => () => undefined }));
vi.mock('./useProjectCreation', () => ({ useProjectCreation: () => ({}) }));
vi.mock('@/components/ui/ConfirmDialog', () => ({
    useConfirmDialog: () => ({ confirm: () => Promise.resolve(true), confirmDialog: null }),
}));
vi.mock('../services/project.service', () => ({ projectService: { getAll: vi.fn(), delete: vi.fn(), setStatus: vi.fn() } }));
vi.mock('@/features/conferences/services/conference.service', () => ({
    conferenceService: { listPaperLinks: vi.fn(), removePaper: vi.fn() },
}));

describe('deleting a project that is a conference paper', () => {
    let container: HTMLDivElement;
    let root: Root;
    const seen = vi.fn<(value: ReturnType<typeof useDashboard>) => void>();
    const dashboard = () => seen.mock.lastCall![0];

    const render = async (status: PaperStatus | null) => {
        vi.mocked(projectService.getAll).mockResolvedValue({ projects: [] } as never);
        vi.mocked(conferenceService.listPaperLinks).mockResolvedValue({
            links: status ? [{
                projectId: 'p1', paperId: 'paper1', paperTitle: 'My paper', status,
                conferenceId: 'c1', conferenceName: 'RIVF 2026', groupName: 'Group A',
            }] : [],
        });
        const Probe = () => { seen(useDashboard()); return null; };
        await act(async () => root.render(createElement(Probe)));
    };

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        useAuthStore.setState({ user: { id: 'u', first_name: 'An', last_name: 'N', email: 'an@example.com', role: 'user' } });
        container = document.createElement('div');
        root = createRoot(container);
    });
    afterEach(async () => {
        await act(async () => root.unmount());
        useAuthStore.setState({ user: null });
        vi.unstubAllGlobals();
    });

    it('removes a draft paper, then the project', async () => {
        await render('draft');
        await act(async () => dashboard().handleDeleteProject('p1'));
        expect(conferenceService.removePaper).toHaveBeenCalledWith('paper1');
        expect(projectService.delete).toHaveBeenCalledWith('p1');
    });

    it.each(['submitted', 'changes_requested', 'approved', 'completed'] as const)('keeps both once the paper is %s', async (status) => {
        await render(status);
        await act(async () => dashboard().handleDeleteProject('p1'));
        expect(conferenceService.removePaper).not.toHaveBeenCalled();
        expect(projectService.delete).not.toHaveBeenCalled();
        expect(dashboard().error).toContain('was submitted to RIVF 2026');
    });

    it('shows why the server kept a project whose paper the owner no longer sees', async () => {
        await render(null);
        const reason = 'This project holds a paper submitted to a conference. Ask an administrator to remove the paper first.';
        vi.mocked(projectService.delete).mockRejectedValue(new Error(reason));
        await act(async () => dashboard().handleDeleteProject('p1'));
        expect(dashboard().error).toBe(reason);
    });

    it.each(['handleTrashProject', 'handleArchiveProject', 'handleRestoreProject'] as const)('%s says why the project did not move', async (action) => {
        await render(null);
        vi.mocked(projectService.setStatus).mockRejectedValue(new Error('Only the owner can do this.'));
        await act(async () => dashboard()[action]('p1'));
        expect(dashboard().error).toBe('Only the owner can do this.');
        vi.mocked(projectService.setStatus).mockRejectedValue(undefined);
        await act(async () => dashboard()[action]('p1'));
        expect(dashboard().error).toBe('Could not move the project.');
    });
});
