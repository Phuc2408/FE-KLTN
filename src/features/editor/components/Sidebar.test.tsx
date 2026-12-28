import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProjectNode } from '../types/editor.type';
import { PROJECT_ASSET_TYPE } from '../utils/assetFiles';
import Sidebar from './Sidebar';

const tree: ProjectNode[] = [
    { id: 'root', name: 'Project', type: 'project', parentId: '' },
    { id: 'images', name: 'images', type: 'folder', parentId: 'root' },
    { id: 'main', name: 'main.tex', type: 'file', parentId: 'root' },
    { id: 'logo', name: 'logo.png', type: 'asset', parentId: 'images' },
];

/** jsdom has no DataTransfer, so a drag of files is faked with the fields read. */
const dragEvent = (type: string, files: File[]) => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', {
        value: { types: ['Files'], files, dropEffect: 'none' },
    });
    return event;
};

describe('editor sidebar', () => {
    let container: HTMLDivElement;
    let root: Root;
    const props = (overrides: Partial<Parameters<typeof Sidebar>[0]> = {}) => ({
        width: 256,
        hidden: false,
        onHide: vi.fn(),
        fileTree: tree,
        fileTreeHeight: 400,
        startResizingY: vi.fn(),
        isResizingY: false,
        outlineData: [],
        onUploadAsset: vi.fn(),
        isUploadingAsset: false,
        selectedNodeId: 'main',
        onSelectNode: vi.fn(),
        mainNodeId: 'main',
        canSetMainEntry: true,
        canManageNodes: true,
        onSetMainEntry: vi.fn(),
        onCreateNode: vi.fn(),
        onRenameNode: vi.fn(),
        onDeleteNode: vi.fn(),
        onDropFiles: vi.fn(),
        ...overrides,
    });
    const render = (value: ReturnType<typeof props>) => act(async () => root.render(createElement(Sidebar, value)));
    const row = (name: string) =>
        Array.from(container.querySelectorAll<HTMLElement>('[data-drop-target]'))
            .find((element) => element.textContent?.includes(name)) as HTMLElement;

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    it('opens rename and delete at the pointer on right-click, none of them marked', async () => {
        const value = props();
        await render(value);

        await act(async () => {
            row('main.tex').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 40, clientY: 60 }));
        });

        const menu = container.querySelector<HTMLElement>('[role="menu"]');
        expect(menu?.style.position || menu?.className).toContain('fixed');
        expect(menu?.style.left).toBe('40px');
        expect(Array.from(menu?.querySelectorAll('[role="menuitem"]') ?? [], (item) => item.textContent))
            .toEqual(['Rename', 'Delete']);
        // Focus would draw the brand focus ring on "Rename" before the pointer reaches it.
        expect(menu?.contains(document.activeElement)).toBe(false);

        const remove = Array.from(menu!.querySelectorAll<HTMLElement>('[role="menuitem"]')).find((item) => item.textContent === 'Delete');
        await act(async () => remove!.click());

        expect(value.onDeleteNode).toHaveBeenCalledWith(expect.objectContaining({ id: 'main' }));
        expect(container.querySelector('[role="menu"]')).toBeNull();
    });

    it('moves focus into the menu when it is opened from the keyboard', async () => {
        await render(props());

        // The context-menu key and Shift+F10 report the primary button.
        await act(async () => {
            row('main.tex').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 0 }));
        });

        expect(document.activeElement?.textContent).toBe('Rename');
    });

    it('leaves the browser menu alone for a viewer', async () => {
        await render(props({ canManageNodes: false }));
        const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 60 });

        await act(async () => {
            row('main.tex').dispatchEvent(event);
        });

        expect(event.defaultPrevented).toBe(false);
        expect(container.querySelector('[role="menu"]')).toBeNull();
    });

    it('lets an image be dragged out with its path from the project root', async () => {
        await render(props({ selectedNodeId: 'logo' })); // opens the images folder
        const setData = vi.fn();
        const event = new Event('dragstart', { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'dataTransfer', { value: { setData, effectAllowed: 'all' } });

        const logo = row('logo.png').querySelector('button')!;
        expect(logo.draggable).toBe(true);
        expect(row('main.tex').querySelector('button')!.draggable).toBe(false);

        await act(async () => {
            logo.dispatchEvent(event);
        });
        expect(setData).toHaveBeenCalledWith(PROJECT_ASSET_TYPE, 'images/logo.png');
    });

    it('uploads files dropped on a folder into it, and elsewhere into the top level', async () => {
        const value = props();
        await render(value);
        const image = new File(['x'], 'chart.png', { type: 'image/png' });

        await act(async () => {
            row('images').dispatchEvent(dragEvent('dragover', [image]));
        });
        expect(container.textContent).toContain('Drop to upload to the “images” folder');

        await act(async () => {
            row('images').dispatchEvent(dragEvent('drop', [image]));
        });
        expect(value.onDropFiles).toHaveBeenLastCalledWith([image], 'images');
        // The folder opens to show the upload.
        expect(container.textContent).toContain('logo.png');

        await act(async () => {
            row('main.tex').dispatchEvent(dragEvent('drop', [image]));
        });
        expect(value.onDropFiles).toHaveBeenLastCalledWith([image], undefined);
    });
});
