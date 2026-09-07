import { useMemo, useState, useEffect } from 'react';
import { editorService } from '../services/editor.service';
import { parseLatexLog } from '../utils/parseLatexLog';

const addCacheBuster = (url: string) => {
    // Blob/data URLs must be used verbatim or they stop resolving.
    if (url.startsWith('blob:') || url.startsWith('data:')) {
        return url;
    }

    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}t=${Date.now()}`;
};

const getRawUrl = (url: string | null) => {
    if (!url) {
        return null;
    }

    return url.split('?t=')[0];
};

export type CompileStatus = 'idle' | 'compiling' | 'success' | 'error';

export function useCompiler(projectId: string, mainNodeId: string | null, initialPdfUrl: string | null) {
    const [pdfUrl, setPdfUrl] = useState<string | null>(null);
    const [isCompiling, setIsCompiling] = useState(false);
    const [status, setStatus] = useState<CompileStatus>('idle');
    const [rawLog, setRawLog] = useState('');

    useEffect(() => {
        setPdfUrl(initialPdfUrl ? addCacheBuster(initialPdfUrl) : null);
    }, [initialPdfUrl]);

    const logEntries = useMemo(() => parseLatexLog(rawLog), [rawLog]);

    const handleCompile = async () => {
        if (!projectId || !mainNodeId) {
            return;
        }

        setIsCompiling(true);
        setStatus('compiling');
        setRawLog('');

        const hadPdfBeforeCompile = Boolean(pdfUrl);
        const previousRawPdfUrl = getRawUrl(pdfUrl);
        let settled = false;

        try {
            await editorService.compileProject(projectId);

            const pollIntervals = [500, 700, 900, 1200, 1200, 1500, 1500, 1500, 1800, 1800];

            for (let index = 0; index < pollIntervals.length; index += 1) {
                await new Promise((resolve) => setTimeout(resolve, pollIntervals[index]));
                const file = await editorService.getFileContent(mainNodeId);

                if (file.lastError) {
                    // The compile failed: surface the log instead of swallowing it.
                    setRawLog(file.lastError);
                    setStatus('error');
                    settled = true;
                    break;
                }

                if (file.pdfUrl) {
                    const isNewPdf = !hadPdfBeforeCompile || file.pdfUrl !== previousRawPdfUrl;

                    if (isNewPdf || index >= 2) {
                        setPdfUrl(addCacheBuster(file.pdfUrl));
                        setStatus('success');
                        settled = true;
                        break;
                    }
                }
            }

            if (!settled) {
                setStatus('error');
                setRawLog(
                    'Quá thời gian chờ biên dịch.\nMáy chủ chưa trả về PDF sau nhiều lần thử. Hãy thử biên dịch lại.'
                );
            }
        } catch (error) {
            console.error('Compile request failed:', error);
            setStatus('error');
            setRawLog(
                `Không gửi được yêu cầu biên dịch.\n${error instanceof Error ? error.message : String(error)}`
            );
        } finally {
            setIsCompiling(false);
        }
    };

    const clearLog = () => {
        setRawLog('');
        setStatus((current) => (current === 'error' ? 'idle' : current));
    };

    return { pdfUrl, isCompiling, handleCompile, status, rawLog, logEntries, clearLog };
}
