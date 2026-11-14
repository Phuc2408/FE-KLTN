import { FtisuComplete } from '@/features/auth/components/FtisuComplete';

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
    const { next } = await searchParams;
    return <FtisuComplete next={typeof next === 'string' ? next : null} />;
}
