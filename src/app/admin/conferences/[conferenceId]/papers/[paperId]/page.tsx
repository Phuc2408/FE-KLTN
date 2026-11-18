import { Suspense } from 'react';
import { PaperReviewPage } from '@/features/conferences';

export default async function AdminPaperPage({ params }: { params: Promise<{ conferenceId: string; paperId: string }> }) {
    const { paperId } = await params;
    return <Suspense><PaperReviewPage paperId={paperId} /></Suspense>;
}
