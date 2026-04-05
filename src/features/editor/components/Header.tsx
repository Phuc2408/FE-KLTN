import { Menu, FileText, Play, Download } from 'lucide-react';

interface HeaderProps {
    projectName: string;
    filename: string;
    isCompiling: boolean;
    onCompile: () => void | Promise<void>;
    pdfUrl: string | null;
}

export default function Header({ filename, isCompiling, onCompile, pdfUrl }: HeaderProps) {
    return (
        <header className="flex items-center justify-between px-4 py-2 border-b border-gray-200 bg-white shadow-sm z-10 shrink-0 h-[50px]">
            <div className="flex items-center gap-4">
                <Menu size={20} className="text-gray-500 cursor-pointer hover:text-gray-800" />
                <span className="text-lg font-bold text-gray-800 tracking-tight">LaTeX Studio</span>
            </div>

            <div className="hidden md:flex text-sm font-medium text-gray-600 bg-gray-100 px-4 py-1.5 rounded-full items-center gap-2 border border-gray-200">
                <FileText size={14} className="text-green-600" />
                <span>{filename}</span>
            </div>

            <div className="flex items-center gap-3">
                <button
                    onClick={onCompile}
                    disabled={isCompiling}
                    className={`flex items-center gap-2 px-5 py-1.5 rounded text-sm font-medium transition-all shadow-sm text-white min-w-[110px] justify-center
                        ${isCompiling ? 'bg-green-400 cursor-wait' : 'bg-green-600 hover:bg-green-700 hover:shadow'}`}
                >
                    {isCompiling ? (
                        <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                    ) : (
                        <Play size={16} fill="currentColor" />
                    )}
                    {isCompiling ? 'Building' : 'Compile'}
                </button>

                <a href={pdfUrl || '#'} download className="flex items-center gap-2 px-3 py-1.5 bg-white border border-gray-300 rounded text-sm font-medium hover:bg-gray-50 text-gray-700">
                    <Download size={16} /> <span className="hidden sm:inline">PDF</span>
                </a>

                <div className="w-8 h-8 bg-green-100 text-green-700 rounded-full flex items-center justify-center font-bold text-xs border border-green-200">
                    U
                </div>
            </div>
        </header>
    );
}