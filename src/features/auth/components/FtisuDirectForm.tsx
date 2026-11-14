'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ftisuService } from '../services/ftisu.service';
import { useAuthStore } from '@/stores/useAuthStore';
import { safeInternalPath } from '@/lib/auth/session';
import { useNextPath, withNext } from '../hooks/useNextPath';

export function FtisuDirectForm() {
    const next = safeInternalPath(useNextPath());
    const [enabled, setEnabled] = useState(false);
    const [register, setRegister] = useState(false);
    const [personal, setPersonal] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const setUser = useAuthStore(state => state.setUser);
    useEffect(() => {
        void ftisuService.config().then(config => {
            setEnabled(config.directAuthEnabled);
            if (!config.directAuthEnabled) setMessage('Đăng nhập/đăng ký trực tiếp chưa được bật. Hãy dùng Tiếp tục với tài khoản FTISU.');
        }).catch(() => setMessage('Chưa kết nối được FTISU.'));
    }, []);
    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string, string>;
        setBusy(true);
        setMessage('');
        try {
            if (register) {
                await ftisuService.register(values);
                setMessage('FTISU đã tiếp nhận đăng ký. Hãy kiểm tra email và yêu cầu xác minh/duyệt trên FTISU.');
            } else {
                const user = await ftisuService.login({ email: values.email, password: values.password });
                setUser(user);
                window.location.assign(next);
            }
        } catch (error) {
            setMessage(typeof error === 'object' && error && 'message' in error ? String(error.message) : 'Yêu cầu FTISU chưa hoàn tất.');
        } finally { setBusy(false); }
    };
    return <div className="rounded-xl border border-line bg-surface p-6">
        <h1 className="text-xl font-bold">{register ? 'Đăng ký tài khoản sinh viên FTISU' : 'Đăng nhập FTISU trực tiếp'}</h1>
        <p className="my-3 text-sm text-ink-muted">Dành cho ứng dụng nội bộ đã được FTISU cấp quyền.</p>
        {enabled && <form onSubmit={submit} className="space-y-3">
            {register ? <>
                <Input label="Mã số sinh viên" name="student_code" required />
                <Input label="Họ và tên" name="full_name" required />
                <label className="block text-sm">Loại email<select name="email_kind" className="ml-2 rounded border border-line p-2" onChange={event => setPersonal(event.target.value === 'PERSONAL')}>
                    <option value="UIT">Email sinh viên UIT</option><option value="PERSONAL">Email cá nhân</option>
                </select></label>
                {personal && <Input label="Email cá nhân" type="email" name="personal_email" required />}
            </> : <Input label="Email FTISU" name="email" type="email" autoComplete="email" required />}
            <Input label="Mật khẩu" name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : undefined} />
            {register && <Input label="Nhập lại mật khẩu" name="confirm_password" type="password" autoComplete="new-password" minLength={8} required />}
            <Button type="submit" loading={busy} fullWidth>{register ? 'Đăng ký FTISU' : 'Đăng nhập FTISU'}</Button>
            <Button type="button" variant="secondary" fullWidth onClick={() => setRegister(!register)}>{register ? 'Tôi đã có tài khoản' : 'Đăng ký tài khoản FTISU'}</Button>
        </form>}
        {message && <p role="status" className="my-3 text-sm">{message}</p>}
        <Link href={withNext('/auth/login', next)} className="mt-4 block text-brand underline">Quay lại đăng nhập</Link>
    </div>;
}
