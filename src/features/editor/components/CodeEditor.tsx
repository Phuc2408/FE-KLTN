import React from 'react';
import { Bold, Italic, ImageIcon, Code } from 'lucide-react';

interface CodeEditorProps {
    code: string;
    onChange: (val: string) => void;
}

export default function CodeEditor({ code, onChange }: CodeEditorProps) {
    return (
        <main className="flex-1 flex flex-col min-w-0 bg-white">
            <div className="flex items-center gap-1 p-2 border-b border-gray-200 bg-white shrink-0 select-none">
                <ToolbarIcon icon={<Bold size={16} />} tooltip="Bold" />
                <ToolbarIcon icon={<Italic size={16} />} tooltip="Italic" />
                <div className="w-px h-4 bg-gray-300 mx-2"></div>
                <ToolbarIcon icon={<ImageIcon size={16} />} tooltip="Insert Image" />
                <ToolbarIcon icon={<Code size={16} />} tooltip="Code Block" />
            </div>

            <div className="flex-1 relative flex overflow-hidden">
                <div className="w-12 py-4 text-right pr-3 text-gray-300 select-none bg-white text-sm font-mono leading-6 border-r border-gray-100 shrink-0">
                    {Array.from({ length: 40 }).map((_, i) => (
                        <div key={i}>{i + 1}</div>
                    ))}
                </div>

                <textarea
                    
                    className="flex-1 bg-white text-gray-800 p-4 pl-2 outline-none resize-none font-mono text-sm leading-6 w-full whitespace-pre-wrap"
                    spellCheck={false}
                    value={code}
                    onChange={(e) => onChange(e.target.value)}
                    style={{ fontFamily: '"Consolas", "Monaco", "Courier New", monospace', color: '#24292e' }}
                />
            </div>
        </main>
    );
}

function ToolbarIcon({ icon, tooltip }: { icon: React.ReactNode, tooltip?: string }) {
    return (
        <button title={tooltip} className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded transition-colors">
            {icon}
        </button>
    );
}