"use client";

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/useAuthStore';
import { projectService } from '../services/project.service';
import { IProject } from '../types/project.type';

export const useDashboard = () => {
    const [projects, setProjects] = useState<IProject[]>([]);
    const [loading, setLoading] = useState(true);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const router = useRouter();
    const { setLogout } = useAuthStore();

    const fetchProjects = async () => {
        try {
            setLoading(true);
            const res = await projectService.getAll();
            console.log("Fetched projects response:", res);
            // CÁCH SỬA LỖI 'NULL': Dùng optional chaining ?.
            if (res.projects) {
                setProjects(res.projects);
            }
        } catch (err) {
            console.error("Fetch error:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchProjects(); }, []);

    const handleCreateProject = async () => {
        try {
            const res = await projectService.create("Untitled Document");

            const projectId = res.projectId

            if (projectId) {
                router.push(`/editor/${projectId}`);
            }

        } catch (error) {
            console.error(error);
        }
    };



    const handleDeleteProject = async (id: string) => {
        if (!window.confirm('Delete this project?')) return;
        try {
            await projectService.delete(id);
            // Dùng id (không có gạch dưới) cho Postgres
            setProjects(prev => prev.filter(p => p.id !== id));
        } catch (error) {
            console.error(error);
        }
    };

    const handleSignOut = () => {
        setLogout();
        router.push("/auth/login");
    };

    return {
        projects, loading, isDropdownOpen, setIsDropdownOpen,
        dropdownRef, handleCreateProject, handleDeleteProject, handleSignOut
    };
};