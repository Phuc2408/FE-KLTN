'use client';
import { FolderIcon, ThreeDotsIcon } from "@/components/icons";
import { useRouter } from "next/navigation";

export const ProjectTable = ({ projects = [], loading, onDelete }: any) => {
    const router = useRouter();
    return (
        <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
            <table className="w-full text-left">
                <thead className="bg-gray-50/50 border-b border-gray-100">
                    <tr className="text-[11px] uppercase tracking-widest font-bold text-gray-400">
                        <th className="px-6 py-4 w-12"><input type="checkbox" className="accent-green-600" /></th>
                        <th className="px-6 py-4">Title</th>
                        <th className="px-6 py-4">Owner</th>
                        <th className="px-6 py-4">Last modified</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                    {projects.map((project: any) => (
                        <tr key={project.id} className="group hover:bg-green-50/20 transition-colors" onClick={() => router.push(`/editor/${project.id}`)}>
                            <td className="px-6 py-5"><input type="checkbox" className="accent-green-600" /></td>
                            <td className="px-6 py-5 font-medium text-gray-800">
                                <div className="flex items-center gap-4">
                                    <FolderIcon className="w-6 h-6 text-blue-400" /> {/* Màu xanh folder đặc trưng */}
                                    <span className="hover:text-green-600 cursor-pointer">{project.title}</span>
                                </div>
                            </td>
                            <td className="px-6 py-5 text-gray-500 text-sm">You</td>
                            <td className="px-6 py-5 text-gray-400 text-sm">19 minutes ago</td>
                            <td className="px-6 py-5 text-right">
                                <button className="p-2 opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-red-500">
                                    <ThreeDotsIcon /> {/* Hoặc TrashIcon */}
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {projects.length === 0 && (
                <div className="py-20 text-center text-gray-400 font-medium">No projects found.</div>
            )}
        </div>
    )
};