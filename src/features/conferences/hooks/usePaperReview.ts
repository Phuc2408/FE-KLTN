'use client';

import { useCallback, useEffect, useState } from 'react';
import { conferenceService } from '../services/conference.service';
import type {
    Conference,
    ConferenceRole,
    CreateCommentInput,
    Paper,
    PaperComment,
    ReviewDecision,
} from '../types/conference.type';
import { approvedVersion, conferenceErrorMessage, finalFileName, latestVersion, saveBlob } from '../utils/paper';

/** State and actions for one paper's review page (advisor and students alike). */
export function usePaperReview(paperId: string) {
    const [conference, setConference] = useState<Conference | null>(null);
    const [paper, setPaper] = useState<Paper | null>(null);
    const [role, setRole] = useState<ConferenceRole | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [versionId, setVersionId] = useState<string | null>(null);
    const [pdf, setPdf] = useState<Blob | null>(null);
    const [pdfError, setPdfError] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            const detail = await conferenceService.getPaper(paperId);
            setConference(detail.conference);
            setPaper(detail.paper);
            setRole(detail.currentUserRole);
            setError(null);
            setVersionId((current) =>
                current && detail.paper.versions.some((version) => version.id === current)
                    ? current
                    : latestVersion(detail.paper)?.id ?? null
            );
        } catch (loadError) {
            setError(conferenceErrorMessage(loadError, 'Không tải được bài.'));
        } finally {
            setLoading(false);
        }
    }, [paperId]);

    useEffect(() => {
        void load();
    }, [load]);

    useEffect(() => {
        if (!versionId) {
            setPdf(null);
            return;
        }

        let active = true;
        setPdfError(null);
        conferenceService
            .getVersionPdf(paperId, versionId)
            .then((blob) => active && setPdf(blob))
            .catch((pdfLoadError) => {
                if (!active) return;
                setPdf(null);
                setPdfError(conferenceErrorMessage(pdfLoadError, 'Không tải được file PDF.'));
            });

        return () => {
            active = false;
        };
    }, [paperId, versionId]);

    const updateComment = (comment: PaperComment) =>
        setPaper((current) =>
            current && {
                ...current,
                comments: current.comments.map((item) => (item.id === comment.id ? comment : item)),
            }
        );

    const addComment = async (input: Omit<CreateCommentInput, 'versionId'>) => {
        if (!versionId) return;
        const comment = await conferenceService.addComment(paperId, { ...input, versionId });
        setPaper((current) => current && { ...current, comments: [...current.comments, comment] });
    };

    const toggleResolved = async (comment: PaperComment) => {
        updateComment({ ...comment, resolved: !comment.resolved });
        try {
            updateComment(await conferenceService.setCommentResolved(paperId, comment.id, !comment.resolved));
        } catch (toggleError) {
            updateComment(comment);
            setError(conferenceErrorMessage(toggleError));
        }
    };

    const deleteComment = async (comment: PaperComment) => {
        try {
            await conferenceService.deleteComment(paperId, comment.id);
            setPaper((current) =>
                current && { ...current, comments: current.comments.filter((item) => item.id !== comment.id) }
            );
        } catch (deleteError) {
            setError(conferenceErrorMessage(deleteError));
        }
    };

    const review = async (decision: ReviewDecision, note: string) => {
        const updated = await conferenceService.review(paperId, decision, note);
        setPaper(updated);
    };

    const downloadFinal = async () => {
        const version = paper && approvedVersion(paper);
        if (!paper || !conference || !version) return;

        const blob = await conferenceService.getVersionPdf(paperId, version.id);
        saveBlob(blob, finalFileName(conference.name, paper, version.number));
        if (paper.status === 'approved') {
            setPaper(await conferenceService.completePaper(paperId));
        }
    };

    return {
        conference,
        paper,
        role,
        loading,
        error,
        versionId,
        setVersionId,
        pdf,
        pdfError,
        reload: load,
        addComment,
        toggleResolved,
        deleteComment,
        review,
        downloadFinal,
    };
}
