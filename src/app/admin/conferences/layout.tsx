import { AdminConferenceWorkspace } from '@/features/conferences/components/ConferenceWorkspace';

export default function AdminConferencesLayout({ children }: { children: React.ReactNode }) {
    return <AdminConferenceWorkspace>{children}</AdminConferenceWorkspace>;
}
