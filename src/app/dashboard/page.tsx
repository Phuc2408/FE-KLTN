"use client";
import { DashboardHeader } from "@/features/projects/components/DashboardHeader";
import { ProjectTable } from "@/features/projects/components/ProjectTable";
import { Sidebar } from "@/features/projects/components/Sidebar";
import { useDashboard } from "@/features/projects/hooks/useDashboard";
import { useAuthStore } from "@/stores/useAuthStore";

export default function DashboardPage() {
    const {
        projects,
        loading,
        handleCreateProject,
    } = useDashboard();

    const { user } = useAuthStore();
    return (
        // Giữ flex row để Sidebar nằm bên trái
        <div className="min-h-screen bg-[#F9FBFC] flex font-sans">

            <Sidebar onCreateProject={handleCreateProject} />

            {/* MAIN CONTENT */}
            {/* 1. ml-64: Để chừa chỗ cho Sidebar (nếu sidebar là fixed) */}
            {/* 2. flex-1: Để main chiếm hết phần còn lại của chiều rộng */}
            {/* 3. flex flex-col: Để xếp Header và Table dọc theo nhau */}
            <main className="flex-1 ml-64 flex flex-col h-screen overflow-hidden">

                {/* Header Area: Cho background trắng hoặc trong suốt tùy design, nhưng quan trọng là full width */}
                <div className="px-8 mt-4 mb-2 border-b border-gray-200 bg-white/50 backdrop-blur-sm sticky top-0 z-10">
                    {/* Truyền user hoặc title vào đây để giống layout xanh "All projects" nằm trên cùng */}
                    <DashboardHeader />
                </div>

                {/* Content Area: Chứa bảng và thanh tìm kiếm */}
                {/* p-8: Padding vừa phải giống layout xanh (thay vì p-12) */}
                {/* overflow-y-auto: Để chỉ vùng này cuộn, header đứng yên (giống app xịn) */}
                <div className="flex-1 p-6 overflow-y-auto">
                    {/* XÓA div max-w-5xl mx-auto ở đây để nội dung tràn full màn hình */}

                    <div className="w-full">
                        <ProjectTable
                            projects={projects}
                            loading={loading}
                        />
                    </div>

                    <div className="mt-6 text-center">
                        <p className="text-xs text-gray-400 font-semibold tracking-wide">
                            Showing {projects?.length || 0} out of {projects?.length || 0} projects
                        </p>
                    </div>
                </div>
            </main>
        </div>
    );
}