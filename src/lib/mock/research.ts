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
    getTextSegments(source)[0] ?? { text: 'Nội dung tài liệu hiện tại', line: 1 };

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
                    title: 'Khoảng trắng không nhất quán',
                    detail: 'Phát hiện nhiều khoảng trắng liên tiếp trong cùng một câu.',
                    severity: 'info',
                    line: index + 1,
                    excerpt: line,
                    suggestion: 'Chuẩn hóa về một khoảng trắng giữa các từ.',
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
                    title: 'Từ ngữ chưa đủ chính xác',
                    detail: `Cụm “${vague[0]}” làm câu kém cụ thể trong văn bản học thuật.`,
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
                    title: 'Từ bị lặp',
                    detail: `Từ “${repeated[1]}” xuất hiện hai lần liên tiếp.`,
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
                title: 'Không phát hiện lỗi ngữ pháp nổi bật',
                detail: 'Bản quét heuristic không thấy mẫu lỗi phổ biến; vẫn nên proofreading thủ công trước khi nộp.',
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
        focus: 'Chính tả, ngữ pháp và lựa chọn từ',
        score,
        summary: score >= 90 ? 'Ngôn ngữ nhìn chung sạch và nhất quán.' : 'Cần rà lại một số lỗi diễn đạt và hình thức.',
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
                    title: 'Câu quá dài',
                    detail: `Câu có ${words} từ; nên tách thành hai câu để giảm tải nhận thức.`,
                    severity: words > 48 ? 'critical' : 'warning',
                    line: segment.line,
                    excerpt: segment.text,
                    suggestion: 'Tách luận điểm chính và phần giải thích thành hai câu độc lập.',
                })
            );
        }

        const informal = segment.text.match(/\b(I think|we think|obviously|clearly|of course)\b/i);
        if (informal) {
            const replacement = segment.text.replace(informal[0], 'The results indicate that');
            findings.push(
                makeFinding('academic', findings.length, {
                    category: 'Academic tone',
                    title: 'Khẳng định mang tính chủ quan',
                    detail: `Cụm “${informal[0]}” nên được thay bằng diễn đạt dựa trên bằng chứng.`,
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
                title: 'Chưa tìm thấy abstract',
                detail: 'Bản thảo nên có abstract nêu vấn đề, phương pháp, kết quả chính và đóng góp.',
                severity: 'critical',
                line: sample.line,
                excerpt: sample.text,
                suggestion: 'Bổ sung môi trường \\begin{abstract} ... \\end{abstract}.',
            })
        );
    }

    if (!/\\(?:keywords|keyword)\b/i.test(source)) {
        const sample = firstSegment(source);
        findings.push(
            makeFinding('academic', findings.length, {
                category: 'Metadata',
                title: 'Chưa khai báo từ khóa',
                detail: 'Từ khóa giúp định vị chủ đề và hỗ trợ lập chỉ mục bài báo.',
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
        focus: 'Văn phong học thuật, độ rõ ràng và tính khách quan',
        score,
        summary: score >= 85 ? 'Văn phong phù hợp với bản thảo học thuật.' : 'Cần tăng độ rõ ràng và bổ sung thành phần học thuật còn thiếu.',
        findings,
    };
};

const buildStructureReviewer = (source: string): ReviewerResult => {
    const findings: ReviewFinding[] = [];
    const checks = [
        {
            pattern: /\\section\*?\{[^}]*introduction[^}]*\}/i,
            category: 'Structure',
            title: 'Chưa nhận diện phần Introduction',
            detail: 'Cần có phần giới thiệu nêu bối cảnh, khoảng trống và đóng góp.',
            severity: 'critical' as const,
        },
        {
            pattern: /\\section\*?\{[^}]*(method|methodology|approach)[^}]*\}/i,
            category: 'Structure',
            title: 'Chưa nhận diện phần Method',
            detail: 'Cần mô tả phương pháp đủ chi tiết để có thể tái lập.',
            severity: 'warning' as const,
        },
        {
            pattern: /\\section\*?\{[^}]*(result|experiment|evaluation)[^}]*\}/i,
            category: 'Evidence',
            title: 'Chưa nhận diện phần Results/Evaluation',
            detail: 'Nên tách rõ kết quả thực nghiệm khỏi diễn giải phương pháp.',
            severity: 'warning' as const,
        },
        {
            pattern: /\\section\*?\{[^}]*(conclusion|discussion)[^}]*\}/i,
            category: 'Structure',
            title: 'Chưa nhận diện phần Conclusion/Discussion',
            detail: 'Cần tổng kết đóng góp, hạn chế và hướng phát triển.',
            severity: 'warning' as const,
        },
        {
            pattern: /\\(?:bibliography\{|begin\{thebibliography\})/i,
            category: 'References',
            title: 'Chưa nhận diện danh mục tài liệu tham khảo',
            detail: 'Bản thảo chưa có bibliography hoặc thebibliography trong file hiện tại.',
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
        focus: 'Cấu trúc, tính nhất quán và cách trình bày',
        score,
        summary: score >= 85 ? 'Cấu trúc chính đã đầy đủ.' : 'Một số section cốt lõi chưa được nhận diện trong file đang mở.',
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
                ? `Ba reviewer đánh giá bản thảo đã khá sẵn sàng; còn ${totalFindings} lưu ý nên rà soát.`
                : decision === 'minor-revision'
                  ? `Bản thảo cần chỉnh sửa nhẹ. Ba reviewer ghi nhận ${totalFindings} vấn đề hoặc khuyến nghị.`
                  : `Bản thảo cần chỉnh sửa đáng kể trước khi nộp. Có ${totalFindings} vấn đề cần xem xét.`,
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
        .trim() || 'Venue mô phỏng';

const createGuidelineResult = (source: string, guideline: GuidelineInput): GuidelineResult => {
    const words = wordCount(stripLatex(source));
    const hasFigure = /\\includegraphics\b/.test(source);
    const rules = [
        {
            id: 'template',
            category: 'Template',
            requirement: 'Khai báo document class của venue',
            status: /\\documentclass(?:\[[^\]]*\])?\{[^}]+\}/.test(source) ? 'pass' as const : 'fail' as const,
            severity: 'critical' as const,
            evidence: /\\documentclass/.test(source) ? 'Đã tìm thấy \\documentclass trong source.' : 'Không tìm thấy \\documentclass.',
        },
        {
            id: 'abstract',
            category: 'Required section',
            requirement: 'Bài báo phải có abstract',
            status: /\\begin\{abstract\}[\s\S]*?\\end\{abstract\}/i.test(source) ? 'pass' as const : 'fail' as const,
            severity: 'critical' as const,
            evidence: /\\begin\{abstract\}/i.test(source) ? 'Đã nhận diện môi trường abstract.' : 'Chưa nhận diện môi trường abstract.',
        },
        {
            id: 'title-author',
            category: 'Metadata',
            requirement: 'Có tiêu đề và thông tin tác giả',
            status: /\\title\{[^}]+\}/.test(source) && /\\author\{[^}]+\}/.test(source) ? 'pass' as const : 'warning' as const,
            severity: 'warning' as const,
            evidence: 'Kiểm tra khai báo \\title và \\author trong file hiện tại.',
        },
        {
            id: 'references',
            category: 'References',
            requirement: 'Có citation và danh mục tài liệu tham khảo',
            status: /\\cite\{/.test(source) && /\\(?:bibliography\{|begin\{thebibliography\})/.test(source) ? 'pass' as const : 'warning' as const,
            severity: 'warning' as const,
            evidence: 'Đối chiếu lệnh \\cite với bibliography trong source.',
        },
        {
            id: 'figures',
            category: 'Figures',
            requirement: 'Hình phải có caption',
            status: !hasFigure || /\\caption\{[^}]+\}/.test(source) ? 'pass' as const : 'warning' as const,
            severity: 'warning' as const,
            evidence: hasFigure ? 'Đã kiểm tra includegraphics và caption.' : 'Không có hình trong file hiện tại.',
        },
        {
            id: 'length',
            category: 'Length',
            requirement: 'Bản thảo không vượt quá giới hạn mô phỏng 8.000 từ',
            status: words <= 8000 ? 'pass' as const : 'fail' as const,
            severity: 'critical' as const,
            evidence: `Đếm được khoảng ${words.toLocaleString('vi-VN')} từ trong file đang mở.`,
        },
        {
            id: 'blind-review',
            category: 'Anonymity',
            requirement: 'Kiểm tra nguy cơ lộ danh tính trong chế độ blind review',
            status: /\\author\{[^}]+\}/.test(source) ? 'warning' as const : 'pass' as const,
            severity: 'warning' as const,
            evidence: /\\author\{[^}]+\}/.test(source) ? 'Source có khai báo author; cần đối chiếu loại submission.' : 'Không thấy khai báo author trực tiếp.',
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
            issues.push('Citation chưa có bibitem tương ứng trong file đang mở.');
        }
        if (entry && !year) {
            issues.push('Không nhận diện được năm xuất bản.');
        }
        if (entry && !doi) {
            issues.push('Không tìm thấy DOI để đối chiếu tự động.');
        }

        const status = !entry ? 'not-found' : issues.length > 0 ? 'mismatch' : 'verified';
        const title = text
            ? text.split(/[.!?]/)[0].slice(0, 110) || `Reference ${key}`
            : `Chưa tìm thấy metadata cho ${key}`;

        return {
            id: `ref-${hashText(key)}`,
            citationKey: key,
            title,
            authors: text ? text.split(/[,.]/)[0].slice(0, 70) : 'Không xác định',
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
    const caption = `Sơ đồ kỹ thuật mô phỏng: ${normalized}`;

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
