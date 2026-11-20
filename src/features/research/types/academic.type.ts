/** Types of the academic revision API behind the gateway (contracts/openapi.yaml, `/ai/revisions`). */

export type RevisionDiffOp = 'equal' | 'del' | 'ins';
export type RevisionSentenceStatus = 'proposed' | 'rejected' | 'unchanged' | 'skipped' | 'error';
export type RevisionJobStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled';

export interface RevisionChecks {
    nli_forward: number | null;
    nli_backward: number | null;
    accepted: boolean | null;
    failed_rules: string[];
    warnings: string[];
}

export interface RevisionSentenceResult {
    index: number;
    paragraph_index: number;
    text: string;
    start: number;
    end: number;
    status: RevisionSentenceStatus;
    proposal: string | null;
    proposal_id: string | null;
    diff: Array<[RevisionDiffOp, string]> | null;
    p_revise: number | null;
    flagged: boolean | null;
    reason: string | null;
    checks: RevisionChecks | null;
}

export interface CreatedRevisionJob {
    id: string;
    status: RevisionJobStatus;
    total: number;
}

export interface RevisionJob {
    id: string;
    status: RevisionJobStatus;
    error: string | null;
    total: number;
    completed: number;
    results: RevisionSentenceResult[];
}

export interface RegenerateRequest {
    text: string;
    paragraph?: string;
    avoid?: string[];
}

export interface RegenerateResult {
    text: string;
    status: 'proposed' | 'no_alternative' | 'skipped' | 'error';
    proposal: string | null;
    proposal_id: string | null;
    diff: Array<[RevisionDiffOp, string]> | null;
    checks: RevisionChecks | null;
}

export interface RevisionFeedback {
    proposal_id: string;
    action: 'accepted' | 'rejected' | 'edited';
    p_revise?: number | null;
    flagged?: boolean | null;
}

/** One suggestion shown to the writer. */
export interface AcademicOption {
    proposal: string;
    proposalId: string | null;
    diff: Array<[RevisionDiffOp, string]>;
    warnings: string[];
}

export type AcademicItemState = 'open' | 'accepted' | 'dismissed';

/** A sentence the reviewer points at, located in the source of the open file. */
export interface AcademicItem {
    key: string;
    line: number;
    sourceStart: number;
    /** The sentence exactly as it is in the source. */
    original: string;
    paragraph: string;
    pRevise: number | null;
    flagged: boolean | null;
    options: AcademicOption[];
    current: number;
    state: AcademicItemState;
    /** Text written into the source when the writer accepted, so it can be undone. */
    applied: string | null;
    regenerating: boolean;
    note: string | null;
}

export type AcademicStatus = 'idle' | 'running' | 'complete' | 'error';

export interface AcademicReviewState {
    status: AcademicStatus;
    items: AcademicItem[];
    /** Sentences analysed so far and in total. */
    done: number;
    total: number;
    error: string | null;
    analyzedSource: string | null;
}
