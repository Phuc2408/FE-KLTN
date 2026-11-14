'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ftisuService } from '../services/ftisu.service';

export function FtisuResetForm({ token }: { token: string }) {
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    return <form className="space-y-4 rounded-xl border border-line bg-surface p-6" onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const new_password = String(data.get('new_password') || '');
        const confirm_password = String(data.get('confirm_password') || '');
        if (new_password !== confirm_password) { setMessage('Mật khẩu nhập lại chưa khớp.'); return; }
        setBusy(true);
        try {
            await ftisuService.resetPassword({ token, new_password, confirm_password });
            form.reset();
            setMessage('Đã đặt lại mật khẩu FTISU. Vui lòng đăng nhập lại.');
        } catch { setMessage('Không đặt lại được mật khẩu. Liên kết có thể đã hết hạn hoặc đã sử dụng.'); }
        finally { setBusy(false); }
    }}>
        <h1 className="text-xl font-bold">Đặt lại mật khẩu FTISU</h1>
        <Input label="Mật khẩu mới" name="new_password" type="password" autoComplete="new-password" minLength={8} required />
        <Input label="Nhập lại mật khẩu mới" name="confirm_password" type="password" autoComplete="new-password" minLength={8} required />
        <Button type="submit" loading={busy} disabled={!token}>Đặt lại mật khẩu FTISU</Button>
        {message && <p role="status">{message}</p>}
        <Link href="/auth/login" className="block text-brand underline">Quay lại đăng nhập</Link>
    </form>;
}
