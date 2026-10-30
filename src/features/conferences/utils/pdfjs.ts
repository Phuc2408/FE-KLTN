import { pdfjs } from 'react-pdf';

// Bundled worker, so the viewer works offline and always matches pdfjs-dist.
// pdf.js touches browser globals on import: load this module client-side only.
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
).toString();

export { pdfjs };

export const countPdfPages = async (pdf: Blob) => {
    const document = await pdfjs.getDocument({ data: new Uint8Array(await pdf.arrayBuffer()) }).promise;
    const pages = document.numPages;
    void document.destroy();
    return pages;
};
