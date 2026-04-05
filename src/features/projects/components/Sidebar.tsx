import { PlusIcon, FolderIcon, UsersIcon, ArchiveIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";

export const Sidebar = ({ onCreateProject }: { onCreateProject: () => void }) => (
    <aside className="w-64 bg-white border-r border-gray-200 h-screen flex flex-col fixed left-0 top-0 z-40">
        <div className="p-7 flex items-center gap-3">
            <div className="w-9 h-9 bg-green-600 rounded-lg flex items-center justify-center text-white font-bold shrink-0 shadow-lg shadow-green-200">L</div>
            <div className="flex flex-col">
                <span className="font-bold text-gray-800 text-base leading-none">LaTeX Studio</span>
                <span className="text-[10px] text-gray-400 font-medium uppercase mt-1">Project Manager</span>
            </div>
        </div>

        <div className="px-4 mb-8">
            <Button onClick={onCreateProject} className="w-full bg-green-600 hover:bg-green-700 h-11 shadow-md shadow-green-100 flex items-center justify-center gap-2 rounded-xl transition-all active:scale-95">
                <PlusIcon className="w-4 h-4 text-white" />
                <span className="text-sm font-bold text-white">New project</span>
            </Button>
        </div>

        <nav className="flex-1 px-3 space-y-1">
            <SidebarLink icon={FolderIcon} label="All projects" active />
            <SidebarLink icon={UsersIcon} label="Shared with you" />
            <SidebarLink icon={ArchiveIcon} label="Archived projects" />
            <SidebarLink icon={TrashIcon} label="Trashed projects" />
        </nav>

        <div className="p-6 mt-auto border-t border-gray-50">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4 px-2">Organize Tags</p>
            <button className="flex items-center gap-3 px-3 py-2 text-sm text-gray-500 hover:text-green-600 transition-colors font-medium">
                <PlusIcon className="w-4 h-4" /> New tag
            </button>
        </div>
    </aside>
);

const SidebarLink = ({ icon: Icon, label, active = false }: any) => (
    <a href="#" className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 ${active ? 'bg-green-50 text-green-700 font-bold shadow-sm border border-green-100/50' : 'text-gray-500 hover:bg-gray-50'
        }`}>
        <Icon className={`w-5 h-5 ${active ? 'text-green-600' : 'text-gray-400'}`} />
        <span className="text-[13.5px]">{label}</span>
    </a>
);