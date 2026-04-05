import { useState, useEffect } from 'react';
import { editorService } from '../services/editor.service';

const addCacheBuster = (url: string) => {
    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}t=${Date.now()}`;
};

const getRawUrl = (url: string | null) => {
    if (!url) {
        return null;
    }

    return url.split('?t=')[0];
};

export function useCompiler(projectId: string, mainNodeId: string | null, initialPdfUrl: string | null) {
    const [pdfUrl, setPdfUrl] = useState<string | null>(null);
    const [isCompiling, setIsCompiling] = useState(false);

    useEffect(() => {
        setPdfUrl(initialPdfUrl ? addCacheBuster(initialPdfUrl) : null);
    }, [initialPdfUrl]);

    const handleCompile = async () => {
        if (!projectId || !mainNodeId) {
            return;
        }

        setIsCompiling(true);
        const hadPdfBeforeCompile = Boolean(pdfUrl);
        const previousRawPdfUrl = getRawUrl(pdfUrl);

        try {
            await editorService.compileProject(projectId);

            const pollIntervals = [500, 700, 900, 1200, 1200, 1500, 1500, 1500, 1800, 1800];
            const maxPolls = pollIntervals.length;
            for (let index = 0; index < maxPolls; index += 1) {
                await new Promise((resolve) => setTimeout(resolve, pollIntervals[index]));
                const file = await editorService.getFileContent(mainNodeId);

                if (file.lastError) {
                    console.error('Compile failed:', file.lastError);
                    break;
                }

                if (file.pdfUrl) {
                    if (!hadPdfBeforeCompile) {
                        setPdfUrl(addCacheBuster(file.pdfUrl));
                        break;
                    }

                    if (file.pdfUrl !== previousRawPdfUrl) {
                        setPdfUrl(addCacheBuster(file.pdfUrl));
                        break;
                    }

                    if (index >= 2) {
                        setPdfUrl(addCacheBuster(file.pdfUrl));
                        break;
                    }
                }
            }
        } catch (error) {
            console.error('Compile request failed:', error);
        } finally {
            setIsCompiling(false);
        }
    };

    return { pdfUrl, isCompiling, handleCompile };
}