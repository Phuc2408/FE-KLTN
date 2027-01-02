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
import { approvedVersion, conferenceErrorMessage, finalFileName, hasErrorCode, latestVersion, saveBlob } from '../utils/paper';
import { useT } from '@/lib/i18n';

/** State and actions for one paper's review page (advisor and students alike). */
export function usePaperReview(paperId: string) {
    const { t } = useT();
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
            setError(conferenceErrorMessage(loadError, t("Could not load the paper.")));
        } finally {
            setLoading(false);
        }
    }, [paperId, t]);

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
                setPdfError(conferenceErrorMessage(pdfLoadError, t("Could not load the PDF.")));
            });

        return () => {
            active = false;
        };
    }, [paperId, versionId, t]);

    const updateComment = (comment: PaperComment) =>
        setPaper((current) =>
            current && {
                ...current,
                comments: current.comments.map((item) => (item.id === comment.id ? comment : item)),
            }
        );

    const addComment = async (input: Omit<CreateCommentInput, 'versionId'> & { versionId?: string }) => {
        const targetVersion = input.versionId ?? versionId;
        if (!targetVersion) return;
        const comment = await conferenceService.addComment(paperId, { ...input, versionId: targetVersion });
        setPaper((current) => current && { ...current, comments: [...current.comments, comment] });
        return comment;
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
            // Somebody replied after this page loaded: show the reply along with the reason.
            if (hasErrorCode(deleteError, 'COMMENT_HAS_REPLIES')) await load();
            setError(conferenceErrorMessage(deleteError));
        }
    };

    const review = async (decision: ReviewDecision, note: string) => {
        if (!versionId) throw new Error(t("Choose a PDF version to review."));
        try { setPaper(await conferenceService.review(paperId, decision, note, versionId)); }
        catch (failure) {
            if (hasErrorCode(failure, 'PAPER_VERSION_STALE')) await load();
            throw failure;
        }
    };

    const reply = async (comment: PaperComment, text: string) => {
        const result = await conferenceService.addComment(paperId, {
            versionId: comment.versionId, parentId: comment.parentId ?? comment.id,
            page: comment.page, x: comment.x, y: comment.y, text, images: [],
        });
        setPaper(current => current && { ...current, comments: [...current.comments, result] });
    };

    const markSubmitted = async () => {
        const version = paper && approvedVersion(paper);
        if (!version) throw new Error(t("No PDF has been approved by every lecturer yet, so there is no FINAL version."));
        setPaper(await conferenceService.completePaper(paperId, version.id));
    };

    const downloadFinal = async () => {
        const version = paper && approvedVersion(paper);
        if (!paper || !conference || !version) return;

        const blob = await conferenceService.getVersionPdf(paperId, version.id);
        saveBlob(blob, finalFileName(conference.name, paper, version.number));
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
        reply,
        markSubmitted,
        downloadFinal,
    };
}
