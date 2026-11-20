import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { detectionFixture } from '../__tests__/fixture';
import AiDetectorPanel from './AiDetectorPanel';

describe('AI detector panel', () => {
    let container: HTMLDivElement;
    let root: Root;
    const props = () => ({
        result: detectionFixture(), isScanning: false, error: null, scannedSelection: false,
        hasSelection: true, hasDocument: true, canScan: true, isStale: false,
        canScanWholeDocument: true, isPreparingDocument: false, scannedDocument: false, onScanWholeDocument: vi.fn(),
        onScanDocument: vi.fn(), onScanSelection: vi.fn(), onScanFile: vi.fn(), onScanText: vi.fn(), onCancel: vi.fn(),
    });
    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.stubEnv('NEXT_PUBLIC_USE_MOCK', 'false');
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });
    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
        vi.unstubAllEnvs();
    });

    it('keeps estimation, decision and HMM localization separate without rewrite controls', async () => {
        const properties = props();
        properties.result.text += '<script>bad()</script>';
        await act(async () => root.render(createElement(AiDetectorPanel, properties)));
        expect(container.textContent).toContain('72.0%');
        expect(container.textContent).toContain('60.0% – 90.0%');
        expect(container.textContent).toContain('Not enough evidence of AI');
        expect(container.textContent).toContain('1/5 units');
        expect(container.querySelector('mark')?.textContent).toBe('hello');
        expect(container.querySelector('script')).toBeNull();
        expect(container.textContent).not.toContain('Rewrite suggestion');
        expect(container.textContent).toContain('Short text');
    });

    it('disables scanning for viewers and announces stale results', async () => {
        await act(async () => root.render(createElement(AiDetectorPanel, { ...props(), canScan: false, isStale: true })));
        expect([...container.querySelectorAll('button')].filter((button) => button.textContent?.includes('Scan')).every((button) => button.disabled)).toBe(true);
        expect(container.querySelector<HTMLInputElement>('input[type=file]')?.disabled).toBe(true);
        expect(container.textContent).toContain('The file changed');
    });

    it('shows mock provenance only in explicit mock mode', async () => {
        vi.stubEnv('NEXT_PUBLIC_USE_MOCK', 'true');
        await act(async () => root.render(createElement(AiDetectorPanel, props())));
        expect(container.textContent).toContain('Mock mode');
    });

    it('scans the whole document independently of the selected source file', async () => {
        const properties = { ...props(), hasDocument: false };
        await act(async () => root.render(createElement(AiDetectorPanel, properties)));
        const buttons = [...container.querySelectorAll('button')];
        const whole = buttons.find((button) => button.textContent?.includes('Scan the whole document'))!;
        expect(whole.disabled).toBe(false);
        expect(buttons.find((button) => button.textContent?.includes('Scan the open source'))?.disabled).toBe(true);
        await act(async () => whole.click());
        expect(properties.onScanWholeDocument).toHaveBeenCalledOnce();
        expect(properties.onScanDocument).not.toHaveBeenCalled();
        expect(container.textContent).toContain('Saves and builds the PDF');
    });

    it('blocks overlapping scans and distinguishes PDF preparation from inference', async () => {
        await act(async () => root.render(createElement(AiDetectorPanel, {
            ...props(), isScanning: true, isPreparingDocument: true, scannedDocument: true,
        })));
        expect([...container.querySelectorAll('button')].filter((button) => button.textContent?.includes('Scan')).every((button) => button.disabled)).toBe(true);
        expect(container.textContent).toContain('Saving the content and building the PDF');
        expect(container.textContent).toContain('whole document (PDF)');
    });

    it('disables whole-document scans without a main entry or during another compile', async () => {
        await act(async () => root.render(createElement(AiDetectorPanel, { ...props(), canScanWholeDocument: false })));
        expect([...container.querySelectorAll('button')].find((button) => button.textContent?.includes('Scan the whole document'))?.disabled).toBe(true);
    });
});
