import { create } from 'zustand';
import type { InlineAction, InlineDetail } from '@/features/editor/codemirror/academicMarks';

/** A sentence the academic reviewer points at, in the source as it was analysed. */
export interface AcademicMark {
    key: string;
    from: number;
    to: number;
    /** The sentence text, to find it again if the source moved since the analysis. */
    text: string;
    line: number;
}

/** Cards in the panel, or the suggestions drawn inside the text like tracked changes. */
export type AcademicViewMode = 'cards' | 'inline';

/**
 * Links the academic reviewer (Research Assistant → Review → Academic) with the code editor:
 * the reviewer publishes the sentences it found, the editor highlights them in the text, and a
 * click on either side brings the other to the same sentence. In the inline view the editor also
 * draws each suggestion and sends the writer's choice back through `action`.
 */
interface AcademicMarksState {
    /** Changes on every new analysis; the editor drops the marks of an older one. */
    runId: number;
    /** The file open in the editor, and the one the marks were found in. */
    openNodeId: string | null;
    nodeId: string | null;
    marks: AcademicMark[];
    /** Keys still waiting for the writer; accepted or dismissed sentences are not highlighted. */
    openKeys: string[];
    /** The current suggestion of each open sentence, for the inline view. */
    details: Record<string, InlineDetail>;
    activeKey: string | null;
    visible: boolean;
    mode: AcademicViewMode;
    /** The panel asks the editor to show a sentence. */
    reveal: { key: string; nonce: number } | null;
    /** The editor tells the panel a highlighted sentence was clicked. */
    picked: { key: string; nonce: number } | null;
    /** The editor tells the panel the writer pressed a button of the inline view. */
    action: { key: string; kind: InlineAction; nonce: number } | null;
    setOpenNode: (nodeId: string | null) => void;
    /** The editor showed the sentence, so opening the file again later does not jump to it. */
    consumeReveal: () => void;
    startRun: () => number;
    publish: (runId: number, marks: AcademicMark[], openKeys: string[], details?: Record<string, InlineDetail>) => void;
    revealMark: (key: string) => void;
    pickMark: (key: string) => void;
    requestAction: (key: string, kind: InlineAction) => void;
    setVisible: (visible: boolean) => void;
    setMode: (mode: AcademicViewMode) => void;
    clear: () => void;
}

let nonce = 0;
const nextNonce = () => ++nonce;

export const useAcademicMarksStore = create<AcademicMarksState>((set, get) => ({
    runId: 0,
    openNodeId: null,
    nodeId: null,
    marks: [],
    openKeys: [],
    details: {},
    activeKey: null,
    visible: true,
    mode: 'cards',
    reveal: null,
    picked: null,
    action: null,

    setOpenNode: (openNodeId) => set({ openNodeId }),
    consumeReveal: () => set({ reveal: null }),
    startRun: () => {
        const runId = get().runId + 1;
        set({ runId, nodeId: get().openNodeId, marks: [], openKeys: [], details: {}, activeKey: null, reveal: null, picked: null, action: null });
        return runId;
    },
    publish: (runId, marks, openKeys, details = {}) => {
        if (runId !== get().runId) return;
        set({ marks, openKeys, details });
    },
    revealMark: (key) => set({ activeKey: key, reveal: { key, nonce: nextNonce() } }),
    pickMark: (key) => set({ activeKey: key, picked: { key, nonce: nextNonce() } }),
    requestAction: (key, kind) => set({ activeKey: key, action: { key, kind, nonce: nextNonce() } }),
    setVisible: (visible) => set({ visible }),
    setMode: (mode) => set({ mode }),
    clear: () => set((state) => ({
        runId: state.runId + 1, nodeId: null, marks: [], openKeys: [], details: {}, activeKey: null, reveal: null, picked: null, action: null,
    })),
}));
