export type AiRiskLevel = "low" | "medium" | "high";

export interface AiSentence {
    id: number;
    /** The sentence exactly as it appears in the source. */
    text: string;
    /** Character offsets into the original document. */
    start: number;
    end: number;
    /** 1-based line number, for jumping the editor to the sentence. */
    line: number;
    /** 0–100 probability that the sentence was machine generated. */
    score: number;
    level: AiRiskLevel;
    /** Paraphrase proposal, present for medium/high risk sentences. */
    suggestion?: string;
}

export interface AiDetectionResult {
    overallScore: number;
    level: AiRiskLevel;
    sentences: AiSentence[];
    wordCount: number;
    analyzedAt: string;
}

export interface AiDetectRequest {
    text: string;
    projectId?: string;
    nodeId?: string;
}
