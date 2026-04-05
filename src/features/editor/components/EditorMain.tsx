'use client';

import { useState, useEffect } from 'react';
import { useEditorLayout } from '../hooks/useEditor';
import { useCompiler } from '../hooks/useCompiler';
import { useOutline } from '../hooks/useOutline';
import { useProject } from '../hooks/useProject';
import { editorService } from '../services/editor.service';

import Header from './Header';
import Sidebar from './Sidebar';
import CodeEditor from './CodeEditor';
import PdfPreview from './PdfPreview';

interface EditorMainProps {
    projectId: string;
}

export default function EditorMain({ projectId }: EditorMainProps) {
    const { projectName, fileTree, mainFile, mainNodeId, loading } =
        useProject(projectId);

    const [editedCode, setEditedCode] = useState<string | null>(null);

    const layout = useEditorLayout();
    const compiler = useCompiler(projectId, mainNodeId, mainFile?.pdfUrl || null);
    const code = editedCode ?? mainFile?.content ?? '';
    const outlineData = useOutline(code);

    const handleCompileLatest = async () => {
        if (mainNodeId && mainFile && editedCode !== null && editedCode !== mainFile.content) {
            try {
                await editorService.updateFileContent(mainNodeId, editedCode);

                for (let attempt = 0; attempt < 5; attempt += 1) {
                    const latestFile = await editorService.getFileContent(mainNodeId);
                    if (latestFile.content === editedCode) {
                        break;
                    }

                    await new Promise((resolve) => setTimeout(resolve, 250));
                }
            } catch (error) {
                console.error('Save before compile failed:', error);
            }
        }

        await compiler.handleCompile();
    };

    useEffect(() => {
        if (!mainNodeId || !mainFile || editedCode === null) {
            return;
        }

        if (editedCode === mainFile.content) {
            return;
        }

        const timeoutId = setTimeout(async () => {
            try {
                await editorService.updateFileContent(mainNodeId, editedCode);
            } catch (error) {
                console.error('Auto-save failed:', error);
            }
        }, 1000);

        return () => clearTimeout(timeoutId);
    }, [editedCode, mainNodeId, mainFile]);

    if (loading) {
        return <div className="flex items-center justify-center h-screen">Loading...</div>;
    }

    return (
        <div className="flex flex-col h-screen bg-white text-gray-800 font-sans overflow-hidden">
            <Header
                filename={mainFile?.fileName || ''}
                projectName={projectName}
                isCompiling={compiler.isCompiling}
                onCompile={handleCompileLatest}
                pdfUrl={compiler.pdfUrl}
            />

            <div className="flex flex-1 overflow-hidden relative">
                <Sidebar
                    fileTree={fileTree}
                    fileTreeHeight={layout.fileTreeHeight}
                    isResizingY={layout.isResizingY}
                    startResizingY={layout.startResizingY}
                    outlineData={outlineData}
                />

                <CodeEditor
                    code={code}
                    onChange={setEditedCode}
                />

                <div
                    onMouseDown={layout.startResizingX}
                    className={`w-1.5 hover:w-3 bg-gray-100 hover:bg-green-500 cursor-col-resize z-20 transition-all flex items-center justify-center shrink-0 border-l border-r border-gray-200 hover:border-green-600
                        ${layout.isResizingX ? 'bg-green-500 w-3 border-green-600' : ''}`}
                >
                    <div className={`h-8 w-1 rounded-full transition-colors ${layout.isResizingX ? 'bg-white' : 'bg-gray-300'}`}></div>
                </div>

                <PdfPreview
                    pdfUrl={compiler.pdfUrl}
                    width={layout.previewWidth}
                    isCompiling={compiler.isCompiling}
                    isResizing={layout.isResizingX}
                />
            </div>
        </div>
    );
}
