export type AiSourceFormat = 'text' | 'latex';

export interface AiUnit {
    idx: number;
    /** UTF-16 offsets into result.text, never the editor source. */
    start: number;
    end: number;
    para: number;
    words: number;
    score: number;
    p: number;
    post: number | null;
    flagged: boolean;
    flagged_p: boolean;
}

export interface AiDetectionResult {
    text: string;
    offsetEncoding: 'utf-16';
    input: { format: AiSourceFormat | 'txt' | 'pdf'; filename?: string };
    n_units: number;
    n_words: number;
    estimation: {
        pihat: number;
        pihat_clipped: number;
        interval: [number, number];
        interval_clipped: [number, number];
        level: number;
    };
    decision: {
        flag: boolean;
        statistic: number;
        threshold: number;
        p_value: number;
        alpha: number;
        rho_z: number;
        meaning: string;
    };
    units: AiUnit[];
    warnings: string[];
    localization: { method: string; threshold: number; n_flagged_hmm: number; n_flagged_p: number };
    n_flagged_units: number;
    analyzedAt: string;
    elapsed_s: number;
    model: string;
    device: 'cpu' | 'cuda';
    layer: Record<string, unknown>;
    fit: Record<string, unknown>;
}

export interface AiDetectRequest {
    text: string;
    sourceFormat?: AiSourceFormat;
    projectId?: string;
    nodeId?: string;
}
