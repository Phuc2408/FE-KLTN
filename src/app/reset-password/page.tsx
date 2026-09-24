import { redirect } from 'next/navigation';

export default async function ResetPasswordCompatibilityPage({
    searchParams,
}: {
    searchParams: Promise<{ token?: string | string[] }>;
}) {
    const { token } = await searchParams;
    const value = Array.isArray(token) ? token[0] : token;

    redirect(value ? `/auth/reset-password/${encodeURIComponent(value)}` : '/auth/forgot-password');
}
