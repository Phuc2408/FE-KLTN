import { Suspense } from "react";
import { PaperReviewPage } from "@/features/conferences";

export default async function Page({
    params,
}: {
    params: Promise<{ conferenceId: string; paperId: string }>;
}) {
    const { paperId } = await params;

    // The review page reads `?comment=` to open a linked comment.
    return (
        <Suspense>
            <PaperReviewPage paperId={paperId} />
        </Suspense>
    );
}
