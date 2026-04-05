import React from 'react';
import { FileText, Folder, Plus, Search, Hash, ChevronRight } from 'lucide-react';
import { OutlineItem, ProjectNode } from '../types/editor.type';

interface SidebarProps {
    fileTree: ProjectNode[];
    fileTreeHeight: number;
    startResizingY: () => void;
    isResizingY: boolean;
    outlineData: OutlineItem[];
}

export default function Sidebar({ fileTree, fileTreeHeight, startResizingY, isResizingY, outlineData }: SidebarProps) {
    const visibleNodes = fileTree
        .filter((node) => node.type !== 'project')
        .sort((first, second) => first.name.localeCompare(second.name));

    return (
        <aside className="w-64 bg-gray-50 border-r border-gray-200 flex flex-col shrink-0 h-full">
            {/* FILE TREE */}
            <div style={{ height: fileTreeHeight }} className="flex flex-col min-h-[100px]">
                <div className="p-3 border-b border-gray-200 bg-gray-50 shrink-0">
                    <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                        <span>File Tree</span>
                        <div className="flex gap-2">
                            <Folder size={14} className="cursor-pointer hover:text-gray-800" />
                            <Plus size={14} className="cursor-pointer hover:text-gray-800" />
                        </div>
                    </div>
                    <div className="relative group">
                        <Search size={14} className="absolute left-2.5 top-2.5 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search..."
                            className="w-full bg-white border border-gray-200 pl-8 pr-2 py-1.5 rounded text-xs focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500"
                        />
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto py-1">
                    {visibleNodes.length === 0 ? (
                        <div className="px-4 py-3 text-xs text-gray-400">No files</div>
                    ) : (
                        visibleNodes.map((node) => (
                            <FileItem
                                key={node.id}
                                active={node.name === 'main.tex'}
                                icon={
                                    node.type === 'folder' ? (
                                        <Folder size={16} className="text-amber-400" />
                                    ) : (
                                        <FileText size={16} />
                                    )
                                }
                                name={node.name}
                            />
                        ))
                    )}
                </div>
            </div>

            {/* VERTICAL RESIZER */}
            <div
                onMouseDown={startResizingY}
                className={`h-1.5 hover:h-2 bg-gray-200 hover:bg-green-500 cursor-row-resize shrink-0 transition-all flex items-center justify-center border-t border-b border-gray-300
                    ${isResizingY ? 'bg-green-500 h-2' : ''}`}
            >
                <div className="w-8 h-0.5 bg-gray-400 rounded-full"></div>
            </div>

            {/* FILE OUTLINE */}
            <div className="flex-1 flex flex-col min-h-0 bg-gray-50">
                <div className="px-4 py-2 bg-gray-100 border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2 sticky top-0">
                    <Hash size={12} /> File Outline
                </div>
                <div className="flex-1 overflow-y-auto py-2">
                    {outlineData.length === 0 ? (
                        <div className="p-4 text-xs text-gray-400 text-center italic">No sections found.</div>
                    ) : (
                        outlineData.map((item) => (
                            <div
                                key={item.id}
                                className={`
                                    group flex items-center gap-2 px-3 py-1.5 cursor-pointer 
                                    hover:bg-green-50 hover:text-green-700 text-sm transition-colors
                                    ${item.type === 'section' ? 'font-semibold text-gray-700' : ''}
                                    ${item.type === 'subsection' ? 'pl-6 text-gray-600' : ''}
                                    ${item.type === 'subsubsection' ? 'pl-9 text-gray-500 italic' : ''}
                                `}
                            >
                                {item.type === 'section' && <ChevronRight size={12} className="text-gray-400 group-hover:text-green-600" />}
                                {item.type !== 'section' && <div className="w-1 h-1 rounded-full bg-gray-400 group-hover:bg-green-500 ml-1 mr-1"></div>}
                                <span className="truncate">{item.title}</span>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </aside>
    );
}

function FileItem({ name, icon, active = false }: { name: string, icon: React.ReactNode, active?: boolean }) {
    return (
        <div className={`flex items-center gap-2 px-4 py-2 cursor-pointer text-sm transition-colors border-l-4
            ${active ? 'bg-green-50 text-green-700 border-green-600 font-medium' : 'text-gray-600 border-transparent hover:bg-gray-100 hover:text-gray-900'}`}>
            {icon}
            <span className="truncate">{name}</span>
        </div>
    )
}