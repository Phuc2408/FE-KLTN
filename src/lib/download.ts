/** Hands the browser a file to save under `fileName`, from a URL it can already read. */
export const saveUrl = (url: string, fileName: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
};

/** Hands the browser bytes to save under `fileName`. */
export const saveBlob = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    saveUrl(url, fileName);
    // The browser has started the download by now; the URL is no longer needed.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
