import type { Conference, Paper } from '../types/conference.type';
import { latestVersion } from '../utils/paper';

export function ReviewProgress({ conference, paper }: { conference: Conference; paper: Paper }) {
    const version = latestVersion(paper);
    if (!version) return null;
    const votes = new Map(paper.reviews.filter(review => review.versionId === version.id && review.currentlyAssigned)
        .map(review => [review.reviewer.email.toLowerCase(), review]));
    const count = conference.reviewers.filter(reviewer => votes.get(reviewer.email.toLowerCase())?.decision === 'approved').length;
    return <div className="border-b border-line px-4 py-3 text-xs">
        <p className="font-semibold text-ink">Vòng duyệt v{version.number}: {count}/{conference.reviewers.length} giảng viên đồng ý</p>
        {!conference.reviewers.length && <p className="mt-1 text-warn-ink">Admin chưa phân công giảng viên.</p>}
        <ul className="mt-2 space-y-1 text-ink-muted">
            {conference.reviewers.map(reviewer => <li key={reviewer.email} className="flex flex-wrap justify-between gap-1">
                <span>{reviewer.name || reviewer.email}</span>
                <span>{votes.get(reviewer.email.toLowerCase())?.decision === 'approved' ? 'Đã duyệt'
                    : votes.get(reviewer.email.toLowerCase())?.decision === 'changes_requested' ? 'Yêu cầu sửa' : 'Chờ duyệt'}</span>
            </li>)}
        </ul>
    </div>;
}
