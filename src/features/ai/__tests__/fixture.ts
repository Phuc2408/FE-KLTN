import type { AiDetectionResult } from '../types/ai.type';

export const detectionFixture = (): AiDetectionResult => ({
    text: '😀 hello world. Second part. Third part. Fourth part. Fifth part.',
    offsetEncoding: 'utf-16', input: { format: 'latex' }, n_units: 5, n_words: 200,
    estimation: { pihat: 0.72, pihat_clipped: 0.72, interval: [0.6, 0.9], interval_clipped: [0.6, 0.9], level: 0.95 },
    decision: { flag: false, statistic: 1.1, threshold: 3.1, p_value: 0.13, alpha: 0.01, rho_z: 0.09, meaning: 'contains AI' },
    units: [{ idx: 0, start: 3, end: 8, para: 0, words: 30, score: 0.8, p: 0.005, post: 0.85, flagged: true, flagged_p: true }],
    warnings: ['Văn bản ngắn; kết quả chưa được kiểm chứng cho độ dài này.'],
    n_flagged_units: 1,
    localization: { method: 'HMM', threshold: 0.379, n_flagged_hmm: 1, n_flagged_p: 1 },
    analyzedAt: '2026-11-03T00:00:00Z', elapsed_s: 0.5, model: 'test', device: 'cpu', layer: {}, fit: {},
});
