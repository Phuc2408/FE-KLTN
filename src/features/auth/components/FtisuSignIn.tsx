'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { ftisuService, type FtisuConfiguration } from '../services/ftisu.service';
import { useNextPath, withNext } from '../hooks/useNextPath';
import { safeInternalPath } from '@/lib/auth/session';

const errors: Record<string, string> = {
    FTISU_ACCESS_DENIED: 'Bạn đã hủy hoặc từ chối đăng nhập FTISU.',
    FTISU_STATE_INVALID: 'Phiên đăng nhập đã hết hạn. Vui lòng thử lại.',
    FTISU_ACCOUNT_LINK_REQUIRED: 'Email đã có tài khoản local. Hãy đăng nhập tài khoản đó, mở Hồ sơ và chọn Liên kết FTISU để giữ các dự án hiện có.',
    FTISU_LINK_EMAIL_MISMATCH: 'Hãy chọn tài khoản FTISU có cùng email đã xác minh với tài khoản local.',
    FTISU_NOT_CONFIGURED: 'Đăng nhập FTISU chưa sẵn sàng.',
    FTISU_UNAVAILABLE: 'FTISU chưa phản hồi. Vui lòng thử lại sau.',
    FTISU_EMAIL_REQUIRED: 'Tài khoản FTISU cần email đã xác minh.',
};

export function FtisuSignIn() {
    const next = useNextPath();
    const [config, setConfig] = useState<FtisuConfiguration | null>(null);
    const [error, setError] = useState('');
    useEffect(() => {
        let active = true;
        void ftisuService.config().then(value => {
            if (!active) return;
            setConfig(value);
            const code = new URL(window.location.href).searchParams.get('ftisu_error');
            if (code) setError(errors[code] || 'Không thể hoàn tất đăng nhập FTISU. Vui lòng thử lại.');
        }).catch(() => { if (active) setError('Chưa kết nối được dịch vụ đăng nhập FTISU.'); });
        return () => { active = false; };
    }, []);
    return <div className="mb-6 space-y-3 border-b border-line pb-6">
        <Button type="button" variant="secondary" fullWidth disabled={!config?.enabled}
            onClick={() => ftisuService.start(next)}>Tiếp tục với tài khoản FTISU</Button>
        {config && !config.enabled && <p className="text-xs text-ink-muted">Đăng nhập FTISU chưa sẵn sàng.</p>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {config?.directAuthEnabled && <Link href={withNext('/auth/ftisu/direct', safeInternalPath(next))} className="block text-center text-xs text-brand">Đăng nhập / đăng ký FTISU trực tiếp</Link>}
    </div>;
}
