'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarClock, GraduationCap, Loader2, UserRound, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { useAuthStore } from '@/stores/useAuthStore';
import { conferenceService } from '../services/conference.service';
import type { ConferenceInvite } from '../types/conference.type';
import { conferenceErrorMessage, formatDeadline } from '../utils/paper';
import ConferenceListPage from './ConferenceListPage';
import { Modal } from './Modal';

/**
 * Target of the shared invite link: the conference list with a join popup on
 * top. Signed-out visitors never get here — AuthGuard sends them to sign in
 * (or register) with `?next=` pointing back at this link.
 */
export default function ConferenceJoinPage({ code }: { code: string }) {
    const router = useRouter();
    const { user } = useAuthStore();
    const [invite, setInvite] = useState<ConferenceInvite | null>(null);
    const [loading, setLoading] = useState(true);
    const [joining, setJoining] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        conferenceService
            .getInvite(code)
            .then(setInvite)
            .catch((loadError) => setError(conferenceErrorMessage(loadError, 'Link mời không hợp lệ.')))
            .finally(() => setLoading(false));
    }, [code]);

    const close = useCallback(() => router.replace('/conferences'), [router]);

    const join = async () => {
        setJoining(true);
        setError(null);
        try {
            const { conferenceId } = await conferenceService.joinByInvite(code);
            router.push(`/conferences/${conferenceId}`);
        } catch (joinError) {
            setError(conferenceErrorMessage(joinError, 'Không tham gia được.'));
            setJoining(false);
        }
    };

    const deadline = formatDeadline(invite?.deadline ?? null);

    return (
        <>
            <ConferenceListPage />

            <Modal
                title="Lời mời tham gia hội nghị"
                icon={<GraduationCap className="size-[18px]" aria-hidden />}
                onClose={close}
            >
                {loading ? (
                    <div className="grid place-items-center py-8" role="status">
                        <Loader2 className="size-6 animate-spin text-brand" aria-hidden />
                        <span className="sr-only">Đang tải lời mời</span>
                    </div>
                ) : invite ? (
                    <div className="text-center">
                        <h3 className="font-display text-2xl font-bold text-ink">{invite.name}</h3>
                        {invite.groupName && (
                            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[13px] font-semibold text-brand-soft-ink">
                                <Users className="size-4" aria-hidden /> Vào nhóm: {invite.groupName}
                            </p>
                        )}
                        <div className="mt-3 flex flex-col items-center gap-1 text-[13px] text-ink-muted">
                            <span className="inline-flex items-center gap-1.5">
                                <UserRound className="size-4" aria-hidden /> Hướng dẫn: {invite.advisorName}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <CalendarClock className="size-4" aria-hidden /> Deadline: {deadline.label}
                            </span>
                        </div>

                        {invite.alreadyMember ? (
                            <Link
                                href={`/conferences/${invite.conferenceId}`}
                                className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-lg bg-brand text-sm font-semibold text-brand-ink hover:opacity-90"
                            >
                                Bạn đã tham gia — mở hội nghị
                            </Link>
                        ) : (
                            <>
                                <div className="mt-6 grid grid-cols-2 gap-2">
                                    <Button variant="secondary" size="lg" onClick={close}>
                                        Để sau
                                    </Button>
                                    <Button size="lg" onClick={() => void join()} loading={joining}>
                                        Tham gia
                                    </Button>
                                </div>
                                <p className="mt-3 text-xs text-ink-subtle">
                                    Tham gia với tài khoản <strong>{user?.email}</strong>
                                </p>
                            </>
                        )}
                    </div>
                ) : null}

                <StatusMessage type={error ? 'error' : null} text={error ?? undefined} className="mt-4" />
            </Modal>
        </>
    );
}
