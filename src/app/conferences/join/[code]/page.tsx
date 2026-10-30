import { ConferenceJoinPage } from "@/features/conferences";

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
    const { code } = await params;

    return <ConferenceJoinPage code={code} />;
}
