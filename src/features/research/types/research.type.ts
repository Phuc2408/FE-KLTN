export type ResearchModule =
    | 'overview'
    | 'review'
    | 'ai'
    | 'plagiarism'
    | 'guideline'
    | 'references'
    | 'report'
    | 'figures';

export type AnalysisStatus = 'idle' | 'running' | 'complete' | 'error';
export type FindingSeverity = 'info' | 'warning' | 'critical';

export interface ModuleState<T> {
    status: AnalysisStatus;
    result: T | null;
    error: string | null;
}

export type ReviewerRole = 'grammar' | 'academic-style' | 'structure';

export interface ReviewFinding {
    id: string;
    category: string;
    title: string;
    detail: string;
    severity: FindingSeverity;
    line: number;
    excerpt: string;
    suggestion?: string;
    replacement?: string;
}

export interface ReviewerResult {
    role: ReviewerRole;
    name: string;
    focus: string;
    score: number;
    summary: string;
    findings: ReviewFinding[];
}

export interface ReviewResult {
    runId: string;
    overallScore: number;
    decision: 'ready' | 'minor-revision' | 'major-revision';
    summary: string;
    reviewers: ReviewerResult[];
    analyzedAt: string;
}

export interface PlagiarismMatch {
    id: string;
    similarity: number;
    line: number;
    excerpt: string;
    matchedText: string;
    sourceTitle: string;
    sourceType: 'paper' | 'web' | 'repository';
}

export interface PlagiarismResult {
    similarityScore: number;
    originalityScore: number;
    scannedWords: number;
    matches: PlagiarismMatch[];
    analyzedAt: string;
}

export type ComplianceStatus = 'pass' | 'warning' | 'fail';

export interface GuidelineRule {
    id: string;
    category: string;
    requirement: string;
    status: ComplianceStatus;
    severity: FindingSeverity;
    evidence: string;
}

export interface GuidelineResult {
    guidelineName: string;
    venueName: string;
    complianceScore: number;
    decision: 'eligible' | 'needs-review' | 'reject-risk';
    rules: GuidelineRule[];
    analyzedAt: string;
}

export type ReferenceStatus = 'verified' | 'mismatch' | 'not-found';

export interface ReferenceRecord {
    id: string;
    citationKey: string;
    title: string;
    authors: string;
    year: string;
    doi?: string;
    line: number;
    status: ReferenceStatus;
    confidence: number;
    issues: string[];
}

export interface ReferenceResult {
    total: number;
    verified: number;
    mismatch: number;
    notFound: number;
    references: ReferenceRecord[];
    analyzedAt: string;
}

export interface FigureDraft {
    id: string;
    title: string;
    prompt: string;
    caption: string;
    palette: 'blue' | 'green' | 'violet';
    layout: 'pipeline' | 'cycle' | 'architecture';
    svg: string;
    createdAt: string;
}

export interface GuidelineInput {
    name: string;
    size: number;
    type: string;
}

export interface ResearchReportSummary {
    readinessScore: number;
    readiness: 'ready' | 'minor-revision' | 'major-revision';
    completedModules: number;
    totalModules: number;
    criticalCount: number;
    warningCount: number;
}
