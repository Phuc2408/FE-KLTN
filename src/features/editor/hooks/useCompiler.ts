import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { editorService } from '../services/editor.service';
import type { PdfPreviewResource } from '../types/editor.type';
import { parseLatexLog } from '../utils/parseLatexLog';
import { msg, useT } from '@/lib/i18n';

const POLL_INTERVAL_MS = 1000;

const errorMessage = (error: unknown) =>
    typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message?: unknown }).message || msg("Unknown error"))
        : String(error);

export type CompileStatus = 'idle' | 'compiling' | 'success' | 'error';

export function useCompiler(
    projectId: string,
    mainNodeId: string | null,
    initialPdfUrl: string | null
) {
    const { t } = useT();
    const [pdfUrl, setPdfUrl] = useState<string | null>(null);
    const [isCompiling, setIsCompiling] = useState(false);
    const [status, setStatus] = useState<CompileStatus>('idle');
    const [rawLog, setRawLog] = useState('');
    const ownedPdfUrlRef = useRef<string | null>(null);
    const previewRequestRef = useRef(0);
    const compileRequestRef = useRef(0);

    const replacePdf = useCallback((resource: PdfPreviewResource | null) => {
        if (ownedPdfUrlRef.current) {
            URL.revokeObjectURL(ownedPdfUrlRef.current);
        }

        ownedPdfUrlRef.current = resource?.revoke ? resource.url : null;
        setPdfUrl(resource?.url ?? null);
    }, []);

    useEffect(() => {
        const requestId = ++previewRequestRef.current;

        if (!initialPdfUrl) {
            replacePdf(null);
            return;
        }

        void editorService.getPdfPreviewResource(initialPdfUrl)
            .then((resource) => {
                if (previewRequestRef.current !== requestId) {
                    if (resource.revoke) URL.revokeObjectURL(resource.url);
                    return;
                }
                replacePdf(resource);
            })
            .catch((error) => {
                console.error(t("Failed to load the latest compiled PDF:"), error);
            });
    }, [initialPdfUrl, replacePdf, t]);

    useEffect(() => () => {
        previewRequestRef.current += 1;
        compileRequestRef.current += 1;
        if (ownedPdfUrlRef.current) {
            URL.revokeObjectURL(ownedPdfUrlRef.current);
        }
    }, []);

    const logEntries = useMemo(() => parseLatexLog(rawLog), [rawLog]);

    const compilePdf = async (): Promise<string | null> => {
        if (!projectId || !mainNodeId) return null;

        setIsCompiling(true);
        setStatus('compiling');
        setRawLog('');
        previewRequestRef.current += 1;
        const requestId = ++compileRequestRef.current;

        try {
            const queued = await editorService.compileProject(projectId);
            if (requestId !== compileRequestRef.current) return null;

            // The worker owns the compile deadline. Queued/running is not a
            // frontend error: keep following this job until a terminal result.
            for (let attempt = 0; requestId === compileRequestRef.current; attempt += 1) {
                if (attempt > 0) {
                    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
                }
                if (requestId !== compileRequestRef.current) return null;

                const job = await editorService.getCompileJob(projectId, queued.jobId);
                if (requestId !== compileRequestRef.current) return null;

                if (job.status === 'failed' || job.status === 'cancelled') {
                    setRawLog(job.log || job.errorCode || t("The compile failed, but the server returned no log."));
                    setStatus('error');
                    return null;
                }

                if (job.status === 'succeeded') {
                    const pdfPath = job.pdfUrl ||
                        `/projects/${projectId}/compilations/${queued.jobId}/pdf`;
                    const resource = await editorService.getPdfPreviewResource(pdfPath);
                    if (requestId !== compileRequestRef.current) {
                        if (resource.revoke) URL.revokeObjectURL(resource.url);
                        return null;
                    }
                    replacePdf(resource);
                    setRawLog(job.log || '');
                    setStatus('success');
                    return resource.url;
                }
            }

        } catch (error) {
            if (requestId !== compileRequestRef.current) return null;
            console.error("Compile request failed:", error);
            setStatus('error');
            setRawLog(
                `${t("Could not send the compile request.")}\n${t(errorMessage(error))}`
            );
        } finally {
            if (requestId === compileRequestRef.current) {
                setIsCompiling(false);
            }
        }
        return null;
    };

    const handleCompile = async () => { await compilePdf(); };

    const reportError = useCallback((message: string) => {
        setRawLog(message);
        setStatus('error');
    }, []);

    const clearLog = () => {
        setRawLog('');
        setStatus((current) => (current === 'error' ? 'idle' : current));
    };

    return { pdfUrl, isCompiling, handleCompile, compilePdf, reportError, status, rawLog, logEntries, clearLog };
}
