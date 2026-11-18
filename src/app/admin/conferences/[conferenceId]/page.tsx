import { ConferenceDetailPage } from '@/features/conferences';

export default async function AdminConferencePage({ params }: { params: Promise<{ conferenceId: string }> }) {
    const { conferenceId } = await params;
    return <ConferenceDetailPage conferenceId={conferenceId} />;
}
