import type { AiDetectionResult, AiSourceFormat, AiUnit } from '@/features/ai/types/ai.type';

/** Contract-shaped fixture for explicit full mock mode; never used by real transport. */
export function detectAiText(source: string, format: AiSourceFormat = 'text'): AiDetectionResult {
    const text = source.normalize('NFC').replace(/\r\n?/g, '\n').trim();
    const words = [...text.matchAll(/\S+/g)];
    const units: AiUnit[] = [];
    for (let i = 0; i < words.length; i += 30) {
        const first = words[i];
        const last = words[Math.min(i + 29, words.length - 1)];
        const idx = units.length;
        const flagged = idx % 4 === 1;
        units.push({ idx, start: first.index!, end: last.index! + last[0].length, para: 0,
            words: Math.min(30, words.length - i), score: flagged ? 0.8 : 0.2, p: flagged ? 0.005 : 0.5,
            post: flagged ? 0.85 : 0.15, flagged, flagged_p: flagged });
    }
    if (units.length < 5) throw Object.assign(new Error('The text is too short: it needs at least 5 analysis units; about 1,300 words or more is best.'), { status: 422, code: 'AI_TEXT_LENGTH_INVALID' });
    return {
        text, offsetEncoding: 'utf-16', input: { format }, n_units: units.length, n_words: words.length,
        estimation: { pihat: 0.25, pihat_clipped: 0.25, interval: [0.1, 0.4], interval_clipped: [0.1, 0.4], level: 0.95 },
        decision: { flag: false, statistic: 1, threshold: 2.33, p_value: 0.15, alpha: 0.01, rho_z: 0.09, meaning: 'MOCK: simulated test' },
        units, n_flagged_units: units.filter((unit) => unit.flagged).length,
        localization: { method: 'MOCK: simulated locations', threshold: 0.5, n_flagged_hmm: units.filter((unit) => unit.flagged).length, n_flagged_p: units.filter((unit) => unit.flagged_p).length },
        warnings: ['MOCK: the figures and highlights are generated to try the interface, not detector results.'],
        analyzedAt: new Date().toISOString(), elapsed_s: 0, model: 'mock-fixture', device: 'cpu', layer: {}, fit: {},
    };
}
