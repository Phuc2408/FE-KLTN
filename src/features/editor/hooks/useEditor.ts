import { useState, useCallback, useEffect } from 'react';

export function useEditorLayout() {
    const [previewWidth, setPreviewWidth] = useState(900);
    const [isResizingX, setIsResizingX] = useState(false);
    const [fileTreeHeight, setFileTreeHeight] = useState(300);
    const [isResizingY, setIsResizingY] = useState(false);

    const startResizingX = useCallback(() => setIsResizingX(true), []);
    const startResizingY = useCallback(() => setIsResizingY(true), []);

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (isResizingX) {
                const newWidth = document.body.clientWidth - e.clientX;
                const maxPreviewWidth = document.body.clientWidth - 350;
                if (newWidth > 300 && newWidth < maxPreviewWidth) {
                    setPreviewWidth(newWidth);
                }
            }
            if (isResizingY) {
                const newHeight = e.clientY - 50;
                if (newHeight > 100 && newHeight < window.innerHeight - 200) {
                    setFileTreeHeight(newHeight);
                }
            }
        };

        const handleMouseUp = () => {
            setIsResizingX(false);
            setIsResizingY(false);
        };

        if (isResizingX || isResizingY) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
            document.body.style.cursor = isResizingX ? 'col-resize' : 'row-resize';
            document.body.style.userSelect = 'none';
        } else {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
            document.body.style.cursor = 'default';
            document.body.style.userSelect = 'auto';
        }

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isResizingX, isResizingY]);

    return { previewWidth, isResizingX, startResizingX, fileTreeHeight, isResizingY, startResizingY };
}