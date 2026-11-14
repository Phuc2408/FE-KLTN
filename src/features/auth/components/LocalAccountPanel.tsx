'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { authService } from '../services/auth.service';
import { ftisuService } from '../services/ftisu.service';

export function LocalAccountPanel({ email }: { email?: string | null }) {
    const [canLink, setCanLink] = useState(false);
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: 'success' | 'error' | null; text: string }>({ type: null, text: '' });
    useEffect(() => {
        let active = true;
        void ftisuService.config().then(config => { if (active) setCanLink(config.enabled); }).catch(() => undefined);
        return () => { active = false; };
    }, []);
    const link = async () => {
        setLoading(true);
        try { await ftisuService.link(); }
        catch (error) { setStatus({ type: 'error', text: error instanceof Error ? error.message : 'Chưa liên kết được FTISU.' }); setLoading(false); }
    };
    const changePassword = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        setLoading(true);
        try {
            await authService.changePassword({ current_password: String(fields.get('current_password') || ''),
                new_password: String(fields.get('new_password') || ''), confirm_password: String(fields.get('confirm_password') || '') });
            form.reset();
            setStatus({ type: 'success', text: 'Đã đổi mật khẩu và đăng xuất các phiên khác.' });
        } catch (error) { setStatus({ type: 'error', text: error instanceof Error ? error.message : 'Chưa đổi được mật khẩu.' }); }
        finally { setLoading(false); }
    };
    return <section className="mt-6 space-y-6 rounded-xl border border-line-strong bg-surface p-5 sm:p-7">
        {canLink && <div className="space-y-3">
            <h2 className="text-lg font-semibold">Liên kết tài khoản FTISU</h2>
            <p className="text-sm text-ink-muted">Xác thực FTISU với email {email}. Các dự án và quyền hiện có được giữ nguyên. Sau khi liên kết, bạn dùng FTISU để đăng nhập; mật khẩu local ngừng hoạt động.</p>
            <Button type="button" variant="secondary" loading={loading} onClick={() => void link()}>Liên kết FTISU</Button>
        </div>}
        <form onSubmit={changePassword} className="max-w-lg space-y-3">
            <h2 className="text-lg font-semibold">Đổi mật khẩu</h2>
            <Input name="current_password" label="Mật khẩu hiện tại" type="password" autoComplete="current-password" required />
            <Input name="new_password" label="Mật khẩu mới" type="password" autoComplete="new-password" minLength={8} required />
            <Input name="confirm_password" label="Nhập lại mật khẩu mới" type="password" autoComplete="new-password" minLength={8} required />
            <Button type="submit" loading={loading}>Đổi mật khẩu</Button>
        </form>
        <StatusMessage type={status.type} text={status.text} />
    </section>;
}
