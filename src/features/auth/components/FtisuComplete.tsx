'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ftisuService } from '../services/ftisu.service';
import { safeInternalPath, clearSession } from '@/lib/auth/session';
import { useAuthStore } from '@/stores/useAuthStore';

export function FtisuComplete({ next }: { next: string | null }) {
    const router = useRouter();
    const setUser = useAuthStore(state => state.setUser);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        let active = true;
        void ftisuService.complete().then(user => {
            if (!active) return;
            setUser(user);
            router.replace(safeInternalPath(next));
        }).catch(() => { if (active) { clearSession(); setFailed(true); } });
        return () => { active = false; };
    }, [next, router, setUser]);
    return <div className="p-8 text-center" role="status">
        {failed ? <><p>Không thể hoàn tất đăng nhập FTISU.</p><Link className="text-brand underline" href="/auth/login">Quay lại đăng nhập</Link></>
            : <p>Đang hoàn tất đăng nhập FTISU…</p>}
    </div>;
}
