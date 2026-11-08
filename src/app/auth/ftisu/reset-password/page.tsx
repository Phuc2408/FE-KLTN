import { FtisuResetForm } from '@/features/auth/components/FtisuResetForm';

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
    const { token } = await searchParams;
    return <FtisuResetForm token={typeof token === 'string' ? token : ''} />;
}
