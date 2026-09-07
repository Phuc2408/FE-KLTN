import { AiDetectionResult, AiRiskLevel, AiSentence } from "@/features/ai/types/ai.type";

/**
 * Deterministic stand-in for the AI-text-detection service.
 *
 * Scores are derived from a hash of the sentence plus a few surface features,
 * so the same document always produces the same report — which makes the UI
 * demonstrable and testable. This is emphatically not a real detector; swap
 * `POST /ai/detect` to the live service and delete this file.
 */

/** Formal connectors that inflate the mock's "machine-like" signal. */
const FORMAL_MARKERS = [
    "moreover", "furthermore", "in conclusion", "additionally", "consequently",
    "it is important to note", "overall", "in summary", "however", "therefore",
    "hơn nữa", "ngoài ra", "do đó", "vì vậy", "nhìn chung", "tóm lại",
    "có thể thấy rằng", "điều này cho thấy", "đóng vai trò quan trọng",
];

const hash = (input: string) => {
    let value = 2166136261;
    for (let index = 0; index < input.length; index += 1) {
        value ^= input.charCodeAt(index);
        value = Math.imul(value, 16777619);
    }
    return Math.abs(value);
};

const toLevel = (score: number): AiRiskLevel => {
    if (score >= 70) return "high";
    if (score >= 40) return "medium";
    return "low";
};

/** Removes LaTeX markup while preserving offsets into the original string. */
const maskLatex = (source: string) => {
    const chars = source.split("");
    const masked = [...chars];

    const blank = (start: number, end: number) => {
        for (let index = start; index < end && index < masked.length; index += 1) {
            if (masked[index] !== "\n") {
                masked[index] = " ";
            }
        }
    };

    // Comments
    const commentRegex = /(^|[^\\])%[^\n]*/g;
    let match: RegExpExecArray | null;
    while ((match = commentRegex.exec(source))) {
        blank(match.index + match[1].length, match.index + match[0].length);
    }

    // Commands and their bracketed arguments
    const commandRegex = /\\[a-zA-Z]+\*?(\s*\[[^\]]*\])?(\s*\{[^{}]*\})?/g;
    while ((match = commandRegex.exec(source))) {
        const isProseCommand = /^\\(section|subsection|subsubsection|textbf|textit|emph)\b/.test(match[0]);

        if (isProseCommand) {
            // Keep the braced argument's prose, drop the command itself.
            const braceStart = match[0].indexOf("{");
            if (braceStart === -1) {
                blank(match.index, match.index + match[0].length);
                continue;
            }
            blank(match.index, match.index + braceStart + 1);
            blank(match.index + match[0].length - 1, match.index + match[0].length);
            continue;
        }

        blank(match.index, match.index + match[0].length);
    }

    // Math
    const mathRegex = /\$[^$]*\$/g;
    while ((match = mathRegex.exec(source))) {
        blank(match.index, match.index + match[0].length);
    }

    return masked.join("");
};

const lineNumberAt = (source: string, offset: number) =>
    source.slice(0, offset).split("\n").length;

const buildSuggestion = (sentence: string): string => {
    let rewritten = sentence.trim();

    const replacements: Array<[RegExp, string]> = [
        [/\bhơn nữa\b/gi, "thêm vào đó"],
        [/\bdo đó\b/gi, "nên"],
        [/\bvì vậy\b/gi, "nên"],
        [/\bnhìn chung\b/gi, "phần lớn trường hợp"],
        [/\bđóng vai trò quan trọng\b/gi, "là yếu tố then chốt"],
        [/\bmoreover\b/gi, "on top of that"],
        [/\bfurthermore\b/gi, "beyond that"],
        [/\btherefore\b/gi, "so"],
        [/\bin conclusion\b/gi, "to close"],
    ];

    for (const [pattern, value] of replacements) {
        rewritten = rewritten.replace(pattern, value);
    }

    // Break an over-long sentence at its middle comma.
    const words = rewritten.split(/\s+/);
    if (words.length > 26) {
        const commaIndex = rewritten.indexOf(", ", Math.floor(rewritten.length / 3));
        if (commaIndex > -1) {
            rewritten = `${rewritten.slice(0, commaIndex)}. ${rewritten
                .slice(commaIndex + 2)
                .replace(/^./, (char) => char.toUpperCase())}`;
        }
    }

    return rewritten === sentence.trim()
        ? `${rewritten} (thử thêm một dẫn chứng hoặc số liệu cụ thể để câu bớt chung chung)`
        : rewritten;
};

export const detectAiText = (source: string): AiDetectionResult => {
    const masked = maskLatex(source);
    const sentences: AiSentence[] = [];

    const sentenceRegex = /[^.!?\n]+[.!?]*/g;
    let match: RegExpExecArray | null;
    let id = 0;

    while ((match = sentenceRegex.exec(masked))) {
        const raw = match[0];
        const trimmed = raw.trim();

        if (trimmed.split(/\s+/).filter(Boolean).length < 4) {
            continue;
        }

        const leading = raw.length - raw.trimStart().length;
        const start = match.index + leading;
        const end = start + trimmed.length;
        const original = source.slice(start, end);

        const lower = trimmed.toLowerCase();
        const wordCount = trimmed.split(/\s+/).length;

        let score = hash(trimmed) % 55; // 0..54 baseline

        if (FORMAL_MARKERS.some((marker) => lower.includes(marker))) {
            score += 22;
        }
        if (wordCount > 24) {
            score += 12;
        }
        if (wordCount < 9) {
            score -= 10;
        }
        if (/[0-9]/.test(trimmed)) {
            score -= 8; // concrete figures read as human
        }

        score = Math.max(3, Math.min(97, score));
        const level = toLevel(score);

        sentences.push({
            id: (id += 1),
            text: original,
            start,
            end,
            line: lineNumberAt(source, start),
            score,
            level,
            suggestion: level === "low" ? undefined : buildSuggestion(original),
        });
    }

    const analysedWords = sentences.reduce(
        (total, sentence) => total + sentence.text.split(/\s+/).filter(Boolean).length,
        0
    );

    // Weight each sentence by length so long passages dominate the headline score.
    const weighted = sentences.reduce(
        (total, sentence) => total + sentence.score * sentence.text.length,
        0
    );
    const totalChars = sentences.reduce((total, sentence) => total + sentence.text.length, 0);
    const overallScore = totalChars === 0 ? 0 : Math.round(weighted / totalChars);

    return {
        overallScore,
        level: toLevel(overallScore),
        sentences,
        wordCount: analysedWords,
        analyzedAt: new Date().toISOString(),
    };
};
