import { SearchIcon } from "@/components/icons";

export const DashboardHeader = ({ user, onToggle, isOpen, dropdownRef, onSignOut }: any) => (
    <header className="flex flex-col gap-4 mb-8">
        {/* Hàng 1: Tiêu đề và Profile */}
        <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-gray-800 tracking-tight">All projects</h1>

            <div className="relative" ref={dropdownRef}>
                <button onClick={onToggle} className="w-9 h-9 bg-green-100 text-green-700 rounded-full flex items-center justify-center font-bold hover:ring-2 hover:ring-green-500 transition-all">
                    {user?.userName?.charAt(0).toUpperCase() || "U"}
                </button>
                {/* Dropdown menu giữ nguyên... */}
            </div>
        </div>

        {/* Hàng 2: Thanh Search dài phủ rộng như bản mẫu */}
        <div className="relative w-full max-w-3xl">
            <input
                type="text"
                placeholder="Search in all projects..."
                className="w-full pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-green-500/20 focus:border-green-500 outline-none transition-all"
            />
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                <SearchIcon className="w-5 h-5" />
            </div>
        </div>
    </header>
);