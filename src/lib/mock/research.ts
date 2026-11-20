import {
    FigureDraft,
    FindingSeverity,
    GuidelineInput,
    GuidelineResult,
    PlagiarismResult,
    ReferenceRecord,
    ReferenceResult,
    ReviewFinding,
    ReviewerResult,
    ReviewResult,
} from '@/features/research/types/research.type';

const MOCK_DELAY_MS = 720;

const wait = (ms = MOCK_DELAY_MS) => new Promise((resolve) => setTimeout(resolve, ms));

const hashText = (value: string) => {
    let hash = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
        hash ^= value.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }
    return Math.abs(hash >>> 0);
};

const clamp = (value: number, minimum: number, maximum: number) =>
    Math.min(Math.max(value, minimum), maximum);

const wordCount = (value: string) => value.trim().split(/\s+/).filter(Boolean).length;

const stripLatex = (value: string) =>
    value
        .replace(/%.*$/gm, ' ')
        .replace(/\\(?:begin|end)\{[^}]+\}/g, ' ')
        .replace(/\\[a-zA-Z@]+\*?(?:\[[^\]]*\])?/g, ' ')
        .replace(/[{}$~^&_]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

interface TextSegment {
    text: string;
    line: number;
}

const getTextSegments = (source: string): TextSegment[] => {
    const segments: TextSegment[] = [];

    source.split(/\r?\n/).forEach((rawLine, lineIndex) => {
        const cleaned = stripLatex(rawLine);
        if (!cleaned || cleaned.length < 12) {
            return;
        }

        cleaned.split(/(?<=[.!?])\s+/).forEach((sentence) => {
            const text = sentence.trim();
            if (text.length >= 12) {
                segments.push({ text, line: lineIndex + 1 });
            }
        });
    });

    return segments;
};

const firstSegment = (source: string): TextSegment =>
    getTextSegments(source)[0] ?? { text: 'Current document content', line: 1 };

const severityWeight: Record<FindingSeverity, number> = {
    info: 3,
    warning: 9,
    critical: 18,
};

const scoreFindings = (findings: ReviewFinding[]) =>
    clamp(
        100 - findings.reduce((total, finding) => total + severityWeight[finding.severity], 0),
        35,
        100
    );

const makeFinding = (
    reviewer: string,
    index: number,
    finding: Omit<ReviewFinding, 'id'>
): ReviewFinding => ({
    id: `${reviewer}-${index}-${hashText(`${finding.line}-${finding.excerpt}`)}`,
    ...finding,
});

const buildGrammarReviewer = (source: string, segments: TextSegment[]): ReviewerResult => {
    const findings: ReviewFinding[] = [];

    source.split(/\r?\n/).forEach((line, index) => {
        if (findings.length >= 4) {
            return;
        }

        const doubleSpace = line.match(/\S {2,}\S/);
        if (doubleSpace) {
            findings.push(
                makeFinding('grammar', findings.length, {
                    category: 'Spacing',
                    title: 'Inconsistent spacing',
                    detail: 'Several consecutive spaces were found in one sentence.',
                    severity: 'info',
                    line: index + 1,
                    excerpt: line,
                    suggestion: 'Use a single space between words.',
                    replacement: line.replace(/ {2,}/g, ' '),
                })
            );
        }
    });

    segments.forEach((segment) => {
        if (findings.length >= 4) {
            return;
        }

        const vague = segment.text.match(/\b(very|really|a lot of|things|good|bad)\b/i);
        if (vague) {
            const replacement = segment.text.replace(vague[0], vague[0].toLowerCase() === 'very' ? 'substantially' : 'several');
            findings.push(
                makeFinding('grammar', findings.length, {
                    category: 'Word choice',
                    title: 'Imprecise wording',
                    detail: `“${vague[0]}” makes the sentence less specific for academic writing.`,
                    severity: 'warning',
                    line: segment.line,
                    excerpt: segment.text,
                    suggestion: replacement,
                    replacement,
                })
            );
        }

        const repeated = segment.text.match(/\b([A-Za-z]{4,})\s+\1\b/i);
        if (repeated) {
            const replacement = segment.text.replace(repeated[0], repeated[1]);
            findings.push(
                makeFinding('grammar', findings.length, {
                    category: 'Grammar',
                    title: 'Repeated word',
                    detail: `The word “${repeated[1]}” appears twice in a row.`,
                    severity: 'warning',
                    line: segment.line,
                    excerpt: segment.text,
                    suggestion: replacement,
                    replacement,
                })
            );
        }
    });

    if (findings.length === 0 && segments.length > 0) {
        const sample = segments[0];
        findings.push(
            makeFinding('grammar', 0, {
                category: 'Proofreading',
                title: 'No notable grammar issues found',
                detail: 'The heuristic scan found no common error patterns; still proofread by hand before submitting.',
                severity: 'info',
                line: sample.line,
                excerpt: sample.text,
            })
        );
    }

    const score = scoreFindings(findings);
    return {
        role: 'grammar',
        name: 'Reviewer 1 · Grammar',
        focus: 'Spelling, grammar and word choice',
        score,
        summary: score >= 90 ? 'The language is clean and consistent overall.' : 'Some wording and formatting issues need another look.',
        findings,
    };
};

const buildAcademicReviewer = (source: string, segments: TextSegment[]): ReviewerResult => {
    const findings: ReviewFinding[] = [];

    segments.forEach((segment) => {
        if (findings.length >= 4) {
            return;
        }

        const words = wordCount(segment.text);
        if (words > 34) {
            findings.push(
                makeFinding('academic', findings.length, {
                    category: 'Clarity',
                    title: 'Sentence too long',
                    detail: `The sentence has ${words} words; split it in two to make it easier to read.`,
                    severity: words > 48 ? 'critical' : 'warning',
                    line: segment.line,
                    excerpt: segment.text,
                    suggestion: 'Put the main point and the explanation in two separate sentences.',
                })
            );
        }

        const informal = segment.text.match(/\b(I think|we think|obviously|clearly|of course)\b/i);
        if (informal) {
            const replacement = segment.text.replace(informal[0], 'The results indicate that');
            findings.push(
                makeFinding('academic', findings.length, {
                    category: 'Academic tone',
                    title: 'Subjective claim',
                    detail: `Replace “${informal[0]}” with wording backed by evidence.`,
                    severity: 'warning',
                    line: segment.line,
                    excerpt: segment.text,
                    suggestion: replacement,
                    replacement,
                })
            );
        }
    });

    if (!/\\begin\{abstract\}/i.test(source)) {
        const sample = firstSegment(source);
        findings.push(
            makeFinding('academic', findings.length, {
                category: 'Abstract',
                title: 'No abstract found',
                detail: 'The draft should have an abstract stating the problem, method, main results and contribution.',
                severity: 'critical',
                line: sample.line,
                excerpt: sample.text,
                suggestion: 'Add a \\begin{abstract} ... \\end{abstract} environment.',
            })
        );
    }

    if (!/\\(?:keywords|keyword)\b/i.test(source)) {
        const sample = firstSegment(source);
        findings.push(
            makeFinding('academic', findings.length, {
                category: 'Metadata',
                title: 'No keywords declared',
                detail: 'Keywords place the topic and help index the paper.',
                severity: 'info',
                line: sample.line,
                excerpt: sample.text,
            })
        );
    }

    const score = scoreFindings(findings);
    return {
        role: 'academic-style',
        name: 'Reviewer 2 · Academic Writing',
        focus: 'Academic style, clarity and objectivity',
        score,
        summary: score >= 85 ? 'The style suits an academic draft.' : 'The draft needs more clarity and the missing academic parts.',
        findings,
    };
};

const buildStructureReviewer = (source: string): ReviewerResult => {
    const findings: ReviewFinding[] = [];
    const checks = [
        {
            pattern: /\\section\*?\{[^}]*introduction[^}]*\}/i,
            category: 'Structure',
            title: 'No Introduction found',
            detail: 'Add an introduction that sets out the context, the gap and the contribution.',
            severity: 'critical' as const,
        },
        {
            pattern: /\\section\*?\{[^}]*(method|methodology|approach)[^}]*\}/i,
            category: 'Structure',
            title: 'No Method section found',
            detail: 'Describe the method in enough detail to be reproduced.',
            severity: 'warning' as const,
        },
        {
            pattern: /\\section\*?\{[^}]*(result|experiment|evaluation)[^}]*\}/i,
            category: 'Evidence',
            title: 'No Results/Evaluation section found',
            detail: 'Keep the experimental results apart from the description of the method.',
            severity: 'warning' as const,
        },
        {
            pattern: /\\section\*?\{[^}]*(conclusion|discussion)[^}]*\}/i,
            category: 'Structure',
            title: 'No Conclusion/Discussion section found',
            detail: 'Sum up the contribution, the limitations and future work.',
            severity: 'warning' as const,
        },
        {
            pattern: /\\(?:bibliography\{|begin\{thebibliography\})/i,
            category: 'References',
            title: 'No bibliography found',
            detail: 'The current file has no bibliography or thebibliography.',
            severity: 'critical' as const,
        },
    ];

    checks.forEach((check, index) => {
        if (!check.pattern.test(source)) {
            const sample = firstSegment(source);
            findings.push(
                makeFinding('structure', index, {
                    category: check.category,
                    title: check.title,
                    detail: check.detail,
                    severity: check.severity,
                    line: sample.line,
                    excerpt: sample.text,
                })
            );
        }
    });

    const score = scoreFindings(findings);
    return {
        role: 'structure',
        name: 'Reviewer 3 · Structure',
        focus: 'Structure, consistency and presentation',
        score,
        summary: score >= 85 ? 'The main structure is complete.' : 'Some core sections were not found in the open file.',
        findings,
    };
};

const createReviewResult = (source: string): ReviewResult => {
    const segments = getTextSegments(source);
    const reviewers = [
        buildGrammarReviewer(source, segments),
        buildAcademicReviewer(source, segments),
        buildStructureReviewer(source),
    ];
    const overallScore = Math.round(
        reviewers.reduce((total, reviewer) => total + reviewer.score, 0) / reviewers.length
    );
    const decision =
        overallScore >= 86 ? 'ready' : overallScore >= 68 ? 'minor-revision' : 'major-revision';
    const totalFindings = reviewers.reduce((total, reviewer) => total + reviewer.findings.length, 0);

    return {
        runId: `review-${Date.now()}`,
        overallScore,
        decision,
        summary:
            decision === 'ready'
                ? `The three reviewers find the draft nearly ready; ${totalFindings} ${totalFindings === 1 ? 'note is' : 'notes are'} worth checking.`
                : decision === 'minor-revision'
                  ? `The draft needs a minor revision. The three reviewers noted ${totalFindings} ${totalFindings === 1 ? 'issue or recommendation' : 'issues or recommendations'}.`
                  : `The draft needs a major revision before submission. ${totalFindings} ${totalFindings === 1 ? 'issue needs' : 'issues need'} attention.`,
        reviewers,
        analyzedAt: new Date().toISOString(),
    };
};

const createPlagiarismResult = (source: string): PlagiarismResult => {
    const segments = getTextSegments(source).filter((segment) => wordCount(segment.text) >= 8);
    const candidates = segments
        .map((segment) => ({ segment, hash: hashText(segment.text) }))
        .filter(({ hash }) => hash % 5 <= 1)
        .slice(0, 3);
    const selected =
        candidates.length > 0
            ? candidates
            : segments.slice(0, 1).map((segment) => ({ segment, hash: hashText(segment.text) }));

    const sources = [
        ['A Survey of Intelligent Research Tools', 'paper'] as const,
        ['Open Research Corpus — Sample Repository', 'repository'] as const,
        ['Academic Writing Guide — Mock Web Index', 'web'] as const,
    ];

    const matches = selected.map(({ segment, hash }, index) => {
        const sourceMeta = sources[hash % sources.length];
        const words = segment.text.split(/\s+/);
        return {
            id: `match-${index}-${hash}`,
            similarity: 68 + (hash % 27),
            line: segment.line,
            excerpt: segment.text,
            matchedText: words.slice(0, Math.min(words.length, 14)).join(' '),
            sourceTitle: sourceMeta[0],
            sourceType: sourceMeta[1],
        };
    });

    const weightedSimilarity = matches.length
        ? Math.round(
              matches.reduce((total, match) => total + match.similarity, 0) /
                  Math.max(segments.length * 2.4, matches.length)
          )
        : 0;
    const similarityScore = clamp(weightedSimilarity, 0, 42);

    return {
        similarityScore,
        originalityScore: 100 - similarityScore,
        scannedWords: wordCount(stripLatex(source)),
        matches,
        analyzedAt: new Date().toISOString(),
    };
};

const venueFromFilename = (name: string) =>
    name
        .replace(/\.[^.]+$/, '')
        .replace(/[-_]+/g, ' ')
        .replace(/\b(guideline|author|instructions?)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim() || 'Simulated venue';

const createGuidelineResult = (source: string, guideline: GuidelineInput): GuidelineResult => {
    const words = wordCount(stripLatex(source));
    const hasFigure = /\\includegraphics\b/.test(source);
    const rules = [
        {
            id: 'template',
            category: 'Template',
            requirement: 'Declares the venue’s document class',
            status: /\\documentclass(?:\[[^\]]*\])?\{[^}]+\}/.test(source) ? 'pass' as const : 'fail' as const,
            severity: 'critical' as const,
            evidence: /\\documentclass/.test(source) ? 'Found \\documentclass in the source.' : 'No \\documentclass found.',
        },
        {
            id: 'abstract',
            category: 'Required section',
            requirement: 'The paper has an abstract',
            status: /\\begin\{abstract\}[\s\S]*?\\end\{abstract\}/i.test(source) ? 'pass' as const : 'fail' as const,
            severity: 'critical' as const,
            evidence: /\\begin\{abstract\}/i.test(source) ? 'Found the abstract environment.' : 'No abstract environment found.',
        },
        {
            id: 'title-author',
            category: 'Metadata',
            requirement: 'Has a title and author information',
            status: /\\title\{[^}]+\}/.test(source) && /\\author\{[^}]+\}/.test(source) ? 'pass' as const : 'warning' as const,
            severity: 'warning' as const,
            evidence: 'Checks the \\title and \\author declarations in the current file.',
        },
        {
            id: 'references',
            category: 'References',
            requirement: 'Has citations and a bibliography',
            status: /\\cite\{/.test(source) && /\\(?:bibliography\{|begin\{thebibliography\})/.test(source) ? 'pass' as const : 'warning' as const,
            severity: 'warning' as const,
            evidence: 'Matches the \\cite commands against the bibliography in the source.',
        },
        {
            id: 'figures',
            category: 'Figures',
            requirement: 'Figures have captions',
            status: !hasFigure || /\\caption\{[^}]+\}/.test(source) ? 'pass' as const : 'warning' as const,
            severity: 'warning' as const,
            evidence: hasFigure ? 'Checked includegraphics and caption.' : 'The current file has no figures.',
        },
        {
            id: 'length',
            category: 'Length',
            requirement: 'The draft stays within the simulated 8,000-word limit',
            status: words <= 8000 ? 'pass' as const : 'fail' as const,
            severity: 'critical' as const,
            evidence: `Counted about ${words.toLocaleString('en-GB')} words in the open file.`,
        },
        {
            id: 'blind-review',
            category: 'Anonymity',
            requirement: 'Checks for identity leaks under blind review',
            status: /\\author\{[^}]+\}/.test(source) ? 'warning' as const : 'pass' as const,
            severity: 'warning' as const,
            evidence: /\\author\{[^}]+\}/.test(source) ? 'The source declares an author; check the submission type.' : 'No direct author declaration found.',
        },
    ];

    const failed = rules.filter((rule) => rule.status === 'fail');
    const warnings = rules.filter((rule) => rule.status === 'warning');
    const complianceScore = clamp(100 - failed.length * 24 - warnings.length * 8, 20, 100);
    const decision = failed.some((rule) => rule.severity === 'critical')
        ? 'reject-risk'
        : warnings.length > 0
          ? 'needs-review'
          : 'eligible';

    return {
        guidelineName: guideline.name,
        venueName: venueFromFilename(guideline.name),
        complianceScore,
        decision,
        rules,
        analyzedAt: new Date().toISOString(),
    };
};

const lineOfIndex = (source: string, index: number) =>
    source.slice(0, Math.max(index, 0)).split(/\r?\n/).length;

const cleanReferenceText = (value: string) => stripLatex(value).replace(/\s+/g, ' ').trim();

const createReferenceResult = (source: string): ReferenceResult => {
    const entries = new Map<string, { text: string; line: number }>();
    const bibitem = /\\bibitem(?:\[[^\]]*\])?\{([^}]+)\}([\s\S]*?)(?=\\bibitem|\\end\{thebibliography\}|$)/g;
    let match: RegExpExecArray | null;

    while ((match = bibitem.exec(source))) {
        entries.set(match[1].trim(), {
            text: cleanReferenceText(match[2]),
            line: lineOfIndex(source, match.index),
        });
    }

    const citations: Array<{ key: string; line: number }> = [];
    const citationPattern = /\\cite(?:\[[^\]]*\])?\{([^}]+)\}/g;
    while ((match = citationPattern.exec(source))) {
        match[1].split(',').forEach((rawKey) => {
            const key = rawKey.trim();
            if (key) {
                citations.push({ key, line: lineOfIndex(source, match?.index ?? 0) });
            }
        });
    }

    const keys = Array.from(new Set([...entries.keys(), ...citations.map((citation) => citation.key)]));
    const references: ReferenceRecord[] = keys.map((key) => {
        const entry = entries.get(key);
        const citation = citations.find((item) => item.key === key);
        const text = entry?.text ?? '';
        const doi = text.match(/10\.\d{4,9}\/[\w.()/:;-]+/i)?.[0];
        const year = text.match(/\b(?:19|20)\d{2}\b/)?.[0] ?? '';
        const issues: string[] = [];

        if (!entry) {
            issues.push('The citation has no matching bibitem in the open file.');
        }
        if (entry && !year) {
            issues.push('The publication year could not be found.');
        }
        if (entry && !doi) {
            issues.push('No DOI found for an automatic check.');
        }

        const status = !entry ? 'not-found' : issues.length > 0 ? 'mismatch' : 'verified';
        const title = text
            ? text.split(/[.!?]/)[0].slice(0, 110) || `Reference ${key}`
            : `No metadata found for ${key}`;

        return {
            id: `ref-${hashText(key)}`,
            citationKey: key,
            title,
            authors: text ? text.split(/[,.]/)[0].slice(0, 70) : 'Unknown',
            year,
            doi,
            line: entry?.line ?? citation?.line ?? 1,
            status,
            confidence:
                status === 'verified' ? 88 + (hashText(key) % 10) : status === 'mismatch' ? 52 + (hashText(key) % 24) : 18,
            issues,
        };
    });

    return {
        total: references.length,
        verified: references.filter((reference) => reference.status === 'verified').length,
        mismatch: references.filter((reference) => reference.status === 'mismatch').length,
        notFound: references.filter((reference) => reference.status === 'not-found').length,
        references,
        analyzedAt: new Date().toISOString(),
    };
};

const escapeXml = (value: string) =>
    value.replace(/[<>&'"]/g, (character) => {
        const entities: Record<string, string> = {
            '<': '&lt;',
            '>': '&gt;',
            '&': '&amp;',
            "'": '&apos;',
            '"': '&quot;',
        };
        return entities[character];
    });

const paletteColors = {
    blue: { primary: '#2563eb', soft: '#dbeafe', ink: '#1e3a8a', accent: '#60a5fa' },
    green: { primary: '#059669', soft: '#d1fae5', ink: '#064e3b', accent: '#34d399' },
    violet: { primary: '#7c3aed', soft: '#ede9fe', ink: '#4c1d95', accent: '#a78bfa' },
};

const svgText = (x: number, y: number, text: string, size = 14, weight = 600) =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="${size}" font-weight="${weight}" fill="#172033">${escapeXml(text)}</text>`;

const createFigureSvg = (
    prompt: string,
    title: string,
    layout: FigureDraft['layout'],
    palette: FigureDraft['palette']
) => {
    const colors = paletteColors[palette];
    const safeTitle = escapeXml(title);
    const description = escapeXml(prompt.slice(0, 105));
    const marker = `<defs><marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0,0 L0,6 L9,3 z" fill="${colors.primary}" /></marker></defs>`;
    let body = '';

    if (layout === 'cycle') {
        const nodes = [
            { x: 150, y: 210, label: 'Prepare' },
            { x: 400, y: 120, label: 'Analyze' },
            { x: 650, y: 210, label: 'Review' },
            { x: 400, y: 330, label: 'Revise' },
        ];
        body = nodes
            .map(
                (node, index) =>
                    `<circle cx="${node.x}" cy="${node.y}" r="58" fill="${colors.soft}" stroke="${colors.primary}" stroke-width="2" />${svgText(node.x, node.y + 5, node.label)}` +
                    (index < nodes.length - 1
                        ? `<path d="M${node.x + 58},${node.y} Q${(node.x + nodes[index + 1].x) / 2},${Math.min(node.y, nodes[index + 1].y) - 28} ${nodes[index + 1].x - 58},${nodes[index + 1].y}" fill="none" stroke="${colors.primary}" stroke-width="3" marker-end="url(#arrow)" />`
                        : '')
            )
            .join('');
        body += `<path d="M355,340 Q150,390 150,270" fill="none" stroke="${colors.primary}" stroke-width="3" marker-end="url(#arrow)" />`;
    } else if (layout === 'architecture') {
        const layers = [
            ['Interface', 'LaTeX editor · Upload · Results'],
            ['Orchestration', 'Review · Detection · Compliance'],
            ['Models & data', 'Local LLM · Detector · Corpus'],
        ];
        body = layers
            .map((layer, index) => {
                const y = 120 + index * 115;
                return `<rect x="105" y="${y}" width="590" height="82" rx="16" fill="${index % 2 === 0 ? colors.soft : '#ffffff'}" stroke="${colors.primary}" stroke-width="2" />${svgText(225, y + 36, layer[0], 15, 700)}${svgText(470, y + 36, layer[1], 13, 500)}${index < layers.length - 1 ? `<line x1="400" y1="${y + 82}" x2="400" y2="${y + 110}" stroke="${colors.primary}" stroke-width="3" marker-end="url(#arrow)" />` : ''}`;
            })
            .join('');
    } else {
        const labels = ['Paper', 'Process', 'Review', 'Report'];
        body = labels
            .map((label, index) => {
                const x = 55 + index * 190;
                return `<rect x="${x}" y="170" width="145" height="88" rx="16" fill="${colors.soft}" stroke="${colors.primary}" stroke-width="2" />${svgText(x + 72.5, 220, label)}${index < labels.length - 1 ? `<line x1="${x + 145}" y1="214" x2="${x + 182}" y2="214" stroke="${colors.primary}" stroke-width="3" marker-end="url(#arrow)" />` : ''}`;
            })
            .join('');
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="460" viewBox="0 0 800 460" role="img" aria-labelledby="title desc"><title id="title">${safeTitle}</title><desc id="desc">${description}</desc><rect width="800" height="460" fill="#f8fafc" />${marker}<text x="400" y="54" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="24" font-weight="700" fill="${colors.ink}">${safeTitle}</text><text x="400" y="82" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="12" fill="#64748b">Editable SVG · Mock technical figure</text>${body}<rect x="40" y="414" width="720" height="1" fill="${colors.accent}" opacity="0.45" /><text x="400" y="440" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="11" fill="#64748b">${description}</text></svg>`;
};

const createFigureDraft = (
    prompt: string,
    options: Pick<FigureDraft, 'layout' | 'palette'>
): FigureDraft => {
    const normalized = prompt.trim();
    const title = normalized.length > 54 ? `${normalized.slice(0, 51)}…` : normalized;
    const caption = `Simulated technical diagram: ${normalized}`;

    return {
        id: `figure-${Date.now()}`,
        title: title || 'Research workflow',
        prompt: normalized,
        caption,
        palette: options.palette,
        layout: options.layout,
        svg: createFigureSvg(normalized, title || 'Research workflow', options.layout, options.palette),
        createdAt: new Date().toISOString(),
    };
};

export const mockResearchService = {
    review: async (source: string) => {
        await wait();
        return createReviewResult(source);
    },

    plagiarism: async (source: string) => {
        await wait(850);
        return createPlagiarismResult(source);
    },

    guideline: async (source: string, guideline: GuidelineInput) => {
        await wait(900);
        return createGuidelineResult(source, guideline);
    },

    references: async (source: string) => {
        await wait(760);
        return createReferenceResult(source);
    },

    figure: async (
        prompt: string,
        options: Pick<FigureDraft, 'layout' | 'palette'>
    ) => {
        await wait(620);
        return createFigureDraft(prompt, options);
    },
};
