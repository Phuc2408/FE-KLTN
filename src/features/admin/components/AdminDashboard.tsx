"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Ban,
    CheckCircle2,
    History,
    KeyRound,
    Loader2,
    LogOut,
    RotateCcw,
    Search,
    ShieldCheck,
    UserCheck,
    Users,
    X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { formatRelativeTime, getInitials } from "@/lib/format";
import { ACCOUNT_ROLE_LABELS } from "@/lib/permissions";
import { adminService } from "../services/admin.service";
import type {
    AccountRole,
    AccountStatus,
    AdminAuditLog,
    AdminStats,
    AdminUser,
} from "../types/admin.type";

type View = "accounts" | "audit";

const messageFromError = (error: unknown) =>
    typeof error === "object" && error !== null && "message" in error
        ? String((error as { message: unknown }).message)
        : "Không thực hiện được thao tác.";

const auditLabel: Record<AdminAuditLog["action"], string> = {
    "account.banned": "Ban tài khoản",
    "account.unbanned": "Mở khóa tài khoản",
    "password_reset.requested": "Gửi reset mật khẩu",
    "sessions.revoked": "Thu hồi phiên đăng nhập",
};

export function AdminDashboard() {
    const [view, setView] = useState<View>("accounts");
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [stats, setStats] = useState<AdminStats | null>(null);
    const [logs, setLogs] = useState<AdminAuditLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [banTarget, setBanTarget] = useState<AdminUser | null>(null);
    const [query, setQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<AccountStatus | "all">("all");
    const [roleFilter, setRoleFilter] = useState<AccountRole | "all">("all");

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [statsResponse, usersResponse, auditResponse] = await Promise.all([
                adminService.getStats(),
                adminService.getUsers(),
                adminService.getAuditLogs(),
            ]);
            setStats(statsResponse);
            setUsers(usersResponse.users);
            setLogs(auditResponse.logs);
        } catch (loadError) {
            setError(messageFromError(loadError));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { void load(); }, [load]);

    const filteredUsers = useMemo(() => {
        const term = query.trim().toLowerCase();
        return users.filter((user) => {
            if (statusFilter !== "all" && user.status !== statusFilter) return false;
            if (roleFilter !== "all" && user.role !== roleFilter) return false;
            if (!term) return true;
            return `${user.firstName} ${user.lastName} ${user.email}`.toLowerCase().includes(term);
        });
    }, [query, roleFilter, statusFilter, users]);

    const refreshAfterMutation = async () => {
        const [statsResponse, usersResponse, auditResponse] = await Promise.all([
            adminService.getStats(),
            adminService.getUsers(),
            adminService.getAuditLogs(),
        ]);
        setStats(statsResponse);
        setUsers(usersResponse.users);
        setLogs(auditResponse.logs);
    };

    const unban = async (user: AdminUser) => {
        if (!window.confirm(`Mở khóa tài khoản ${user.email}?`)) return;
        setBusyId(user.id);
        setError(null);
        setNotice(null);
        try {
            await adminService.setAccountStatus(user.id, "active");
            await refreshAfterMutation();
            setNotice(`Đã mở khóa tài khoản ${user.email}.`);
        } catch (actionError) {
            setError(messageFromError(actionError));
        } finally {
            setBusyId(null);
        }
    };

    const resetPassword = async (user: AdminUser) => {
        if (!window.confirm(`Gửi link reset mật khẩu đến ${user.email}?`)) return;
        setBusyId(user.id);
        setError(null);
        setNotice(null);
        try {
            const response = await adminService.requestPasswordReset(user.id);
            await refreshAfterMutation();
            setNotice(`Đã gửi link reset đến ${response.sentTo}; link hiệu lực 30 phút.`);
        } catch (actionError) {
            setError(messageFromError(actionError));
        } finally {
            setBusyId(null);
        }
    };

    const revokeSessions = async (user: AdminUser) => {
        if (!window.confirm(`Đăng xuất ${user.email} khỏi tất cả thiết bị?`)) return;
        setBusyId(user.id);
        setError(null);
        setNotice(null);
        try {
            await adminService.revokeSessions(user.id);
            await refreshAfterMutation();
            setNotice(`Đã thu hồi tất cả phiên đăng nhập của ${user.email}.`);
        } catch (actionError) {
            setError(messageFromError(actionError));
        } finally {
            setBusyId(null);
        }
    };

    const submitBan = async (reason: string, bannedUntil?: string) => {
        if (!banTarget) return;
        setBusyId(banTarget.id);
        setError(null);
        setNotice(null);
        try {
            await adminService.setAccountStatus(banTarget.id, "banned", { reason, bannedUntil });
            const email = banTarget.email;
            setBanTarget(null);
            await refreshAfterMutation();
            setNotice(`Đã khóa tài khoản ${email}.`);
        } catch (actionError) {
            setError(messageFromError(actionError));
            throw actionError;
        } finally {
            setBusyId(null);
        }
    };

    return (
        <>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Admin console</p>
                    <h1 className="mt-1 text-2xl font-bold text-ink">Quản lý tài khoản</h1>
                    <p className="mt-1 text-sm text-ink-muted">Kiểm soát truy cập và các thao tác bảo mật của người dùng.</p>
                </div>
                <div className="inline-flex w-fit rounded-lg border border-line bg-surface p-1">
                    <ViewButton active={view === "accounts"} icon={Users} onClick={() => setView("accounts")}>Accounts</ViewButton>
                    <ViewButton active={view === "audit"} icon={History} onClick={() => setView("audit")}>Audit log</ViewButton>
                </div>
            </div>

            {error && (
                <div role="alert" className="mt-5 flex items-start justify-between gap-3 rounded-lg border border-danger-line bg-danger-soft px-4 py-3 text-sm font-medium text-danger-ink">
                    <span>{error}</span>
                    <button type="button" onClick={() => setError(null)} aria-label="Đóng thông báo lỗi"><X className="size-4" /></button>
                </div>
            )}
            {notice && (
                <div role="status" className="mt-5 flex items-center justify-between gap-3 rounded-lg border border-brand-line bg-brand-soft px-4 py-3 text-sm font-medium text-brand-soft-ink">
                    <span className="flex items-center gap-2"><CheckCircle2 className="size-4" aria-hidden />{notice}</span>
                    <button type="button" onClick={() => setNotice(null)} aria-label="Đóng thông báo"><X className="size-4" /></button>
                </div>
            )}

            {view === "accounts" ? (
                <>
                    <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Account statistics">
                        <StatCard label="Tổng tài khoản" value={stats?.totalUsers} icon={Users} />
                        <StatCard label="Đang hoạt động" value={stats?.activeUsers} icon={UserCheck} tone="success" />
                        <StatCard label="Đã bị khóa" value={stats?.bannedUsers} icon={Ban} tone="danger" />
                        <StatCard label="Quản trị viên" value={stats?.administrators} icon={ShieldCheck} />
                    </section>

                    <section className="mt-6 overflow-hidden rounded-xl border border-line-strong bg-surface shadow-sm">
                        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
                            <label className="relative min-w-0 flex-1">
                                <span className="sr-only">Tìm tài khoản</span>
                                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
                                <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm theo tên hoặc email…" className="h-10 w-full rounded border border-line-strong bg-surface pl-9 pr-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand-line" />
                            </label>
                            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as AccountStatus | "all")} aria-label="Lọc trạng thái" className="h-10 w-full rounded border border-line-strong bg-surface px-3 text-sm outline-none focus:border-brand sm:w-auto">
                                <option value="all">Mọi trạng thái</option>
                                <option value="active">Đang hoạt động</option>
                                <option value="banned">Đã bị khóa</option>
                            </select>
                            <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value as AccountRole | "all")} aria-label="Lọc role" className="h-10 w-full rounded border border-line-strong bg-surface px-3 text-sm outline-none focus:border-brand sm:w-auto">
                                <option value="all">Mọi role</option>
                                <option value="user">{ACCOUNT_ROLE_LABELS.user}</option>
                                <option value="admin">{ACCOUNT_ROLE_LABELS.admin}</option>
                            </select>
                        </div>

                        <div className="scrollbar-slim hidden overflow-x-auto md:block">
                            <table className="w-full min-w-[900px] text-left">
                                <thead className="border-b border-line bg-canvas-accent text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                                    <tr>
                                        <th className="px-5 py-3.5">Tài khoản</th>
                                        <th className="px-5 py-3.5">Role</th>
                                        <th className="px-5 py-3.5">Trạng thái</th>
                                        <th className="px-5 py-3.5">Đăng nhập gần nhất</th>
                                        <th className="px-5 py-3.5 text-right"><span className="sr-only">Hành động</span></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                    {loading ? (
                                        Array.from({ length: 4 }).map((_, index) => <UserSkeleton key={index} />)
                                    ) : filteredUsers.length > 0 ? (
                                        filteredUsers.map((user) => (
                                            <tr key={user.id} className="transition-colors hover:bg-canvas-accent">
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <span className="grid size-9 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-soft-ink">{getInitials(user.firstName, user.lastName)}</span>
                                                        <div className="min-w-0">
                                                            <p className="font-semibold text-ink">{user.firstName} {user.lastName}</p>
                                                            <p className="text-xs text-ink-muted">{user.email}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4"><RoleBadge role={user.role} /></td>
                                                <td className="px-5 py-4">
                                                    <StatusBadge user={user} />
                                                    {user.banReason && <p className="mt-1 max-w-52 truncate text-[11px] text-ink-subtle" title={user.banReason}>{user.banReason}</p>}
                                                </td>
                                                <td className="px-5 py-4 text-sm text-ink-muted">{formatRelativeTime(user.lastLoginAt)}</td>
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center justify-end gap-1">
                                                        {user.status === "active" ? (
                                                            <ActionButton disabled={user.role === "admin" || busyId === user.id} icon={Ban} label={`Ban ${user.email}`} tone="danger" onClick={() => setBanTarget(user)} />
                                                        ) : (
                                                            <ActionButton disabled={busyId === user.id} icon={RotateCcw} label={`Mở khóa ${user.email}`} onClick={() => void unban(user)} />
                                                        )}
                                                        <ActionButton disabled={busyId === user.id} icon={KeyRound} label={`Gửi reset mật khẩu cho ${user.email}`} onClick={() => void resetPassword(user)} />
                                                        <ActionButton disabled={busyId === user.id} icon={LogOut} label={`Thu hồi phiên đăng nhập của ${user.email}`} onClick={() => void revokeSessions(user)} />
                                                        {busyId === user.id && <Loader2 className="ml-1 size-4 animate-spin text-brand" aria-hidden />}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr><td colSpan={5} className="px-6 py-16 text-center text-sm text-ink-muted">Không có tài khoản phù hợp.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="divide-y divide-line md:hidden">
                            {loading ? (
                                Array.from({ length: 4 }).map((_, index) => (
                                    <div key={index} className="animate-shimmer p-4">
                                        <span className="block h-10 w-56 max-w-full rounded bg-canvas-accent" />
                                        <span className="mt-3 block h-8 w-full rounded bg-canvas-accent" />
                                    </div>
                                ))
                            ) : filteredUsers.length > 0 ? (
                                filteredUsers.map((user) => (
                                    <article key={user.id} className="p-4">
                                        <div className="flex items-start gap-3">
                                            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-soft-ink">
                                                {getInitials(user.firstName, user.lastName)}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate font-semibold text-ink">{user.firstName} {user.lastName}</p>
                                                <p className="truncate text-xs text-ink-muted">{user.email}</p>
                                            </div>
                                            <RoleBadge role={user.role} />
                                        </div>

                                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                                            <StatusBadge user={user} />
                                            <span className="text-xs text-ink-subtle">{formatRelativeTime(user.lastLoginAt)}</span>
                                        </div>
                                        {user.banReason && (
                                            <p className="mt-2 rounded bg-danger-soft px-2.5 py-2 text-xs text-danger-ink">{user.banReason}</p>
                                        )}

                                        <div className="mt-3 flex items-center justify-end gap-1 border-t border-line pt-3">
                                            {user.status === "active" ? (
                                                <ActionButton disabled={user.role === "admin" || busyId === user.id} icon={Ban} label={`Ban ${user.email}`} tone="danger" onClick={() => setBanTarget(user)} />
                                            ) : (
                                                <ActionButton disabled={busyId === user.id} icon={RotateCcw} label={`Mở khóa ${user.email}`} onClick={() => void unban(user)} />
                                            )}
                                            <ActionButton disabled={busyId === user.id} icon={KeyRound} label={`Gửi reset mật khẩu cho ${user.email}`} onClick={() => void resetPassword(user)} />
                                            <ActionButton disabled={busyId === user.id} icon={LogOut} label={`Thu hồi phiên đăng nhập của ${user.email}`} onClick={() => void revokeSessions(user)} />
                                            {busyId === user.id && <Loader2 className="ml-1 size-4 animate-spin text-brand" aria-hidden />}
                                        </div>
                                    </article>
                                ))
                            ) : (
                                <div className="px-6 py-14 text-center text-sm text-ink-muted">Không có tài khoản phù hợp.</div>
                            )}
                        </div>
                        {!loading && <p className="border-t border-line px-5 py-3 text-xs text-ink-subtle">Hiển thị {filteredUsers.length} / {users.length} tài khoản</p>}
                    </section>
                </>
            ) : (
                <AuditLog logs={logs} loading={loading} />
            )}

            {banTarget && (
                <BanDialog
                    user={banTarget}
                    busy={busyId === banTarget.id}
                    onClose={() => setBanTarget(null)}
                    onSubmit={submitBan}
                />
            )}
        </>
    );
}

function StatCard({ label, value, icon: Icon, tone = "brand" }: { label: string; value?: number; icon: typeof Users; tone?: "brand" | "success" | "danger" }) {
    const toneClass = tone === "danger" ? "bg-danger-soft text-danger-ink" : tone === "success" ? "bg-brand-soft text-brand" : "bg-canvas-accent text-brand";
    return <article className="rounded-xl border border-line-strong bg-surface p-5 shadow-sm"><div className="flex items-center justify-between"><span className={cn("grid size-10 place-items-center rounded-lg", toneClass)}><Icon className="size-5" aria-hidden /></span><span className="text-2xl font-bold text-ink">{value ?? "—"}</span></div><p className="mt-3 text-sm font-medium text-ink-muted">{label}</p></article>;
}

function ViewButton({ active, icon: Icon, onClick, children }: { active: boolean; icon: typeof Users; onClick: () => void; children: React.ReactNode }) {
    return <button type="button" onClick={onClick} className={cn("inline-flex h-8 cursor-pointer items-center gap-1.5 rounded px-3 text-[13px] font-medium transition-colors", active ? "bg-brand text-brand-ink" : "text-ink-muted hover:bg-canvas-accent hover:text-brand")}><Icon className="size-4" aria-hidden />{children}</button>;
}

function RoleBadge({ role }: { role: AccountRole }) {
    return <span className={cn("inline-flex rounded px-2 py-1 text-xs font-semibold", role === "admin" ? "bg-brand-soft text-brand-soft-ink" : "bg-canvas-accent text-ink-muted")}>{ACCOUNT_ROLE_LABELS[role]}</span>;
}

function StatusBadge({ user }: { user: AdminUser }) {
    const until = user.bannedUntil ? ` đến ${new Date(user.bannedUntil).toLocaleDateString("vi-VN")}` : "";
    return <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-semibold", user.status === "active" ? "bg-brand-soft text-brand-soft-ink" : "bg-danger-soft text-danger-ink")}>{user.status === "active" ? "Hoạt động" : `Đã khóa${until}`}</span>;
}

function ActionButton({ icon: Icon, label, onClick, disabled = false, tone = "default" }: { icon: typeof Ban; label: string; onClick: () => void; disabled?: boolean; tone?: "default" | "danger" }) {
    return <button type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick} className={cn("grid size-8 cursor-pointer place-items-center rounded transition-colors disabled:opacity-35", tone === "danger" ? "text-ink-subtle hover:bg-danger-soft hover:text-danger-ink" : "text-ink-subtle hover:bg-brand-soft hover:text-brand")}><Icon className="size-[17px]" aria-hidden /></button>;
}

function UserSkeleton() {
    return <tr className="animate-shimmer"><td className="px-5 py-4"><span className="block h-9 w-52 rounded bg-canvas-accent" /></td><td className="px-5 py-4"><span className="block h-6 w-14 rounded bg-canvas-accent" /></td><td className="px-5 py-4"><span className="block h-6 w-20 rounded bg-canvas-accent" /></td><td className="px-5 py-4"><span className="block h-4 w-24 rounded bg-canvas-accent" /></td><td /></tr>;
}

function AuditLog({ logs, loading }: { logs: AdminAuditLog[]; loading: boolean }) {
    return <section className="mt-6 overflow-hidden rounded-xl border border-line-strong bg-surface shadow-sm"><div className="border-b border-line px-5 py-4"><h2 className="font-bold text-ink">Nhật ký quản trị</h2><p className="mt-1 text-[13px] text-ink-muted">Các thao tác nhạy cảm được ghi lại để truy vết.</p></div>{loading ? <div className="flex min-h-48 items-center justify-center"><Loader2 className="size-5 animate-spin text-brand" /></div> : logs.length ? <div className="divide-y divide-line">{logs.map((log) => <article key={log.id} className="flex gap-3 px-5 py-4"><span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-canvas-accent text-brand"><History className="size-4" /></span><div className="min-w-0 flex-1"><p className="text-sm text-ink"><strong>{log.actorName}</strong> · {auditLabel[log.action]} · <strong>{log.targetName}</strong></p><p className="mt-0.5 text-xs text-ink-muted">{log.targetEmail}{log.detail ? ` · ${log.detail}` : ""}</p></div><time className="shrink-0 text-xs text-ink-subtle" dateTime={log.createdAt}>{formatRelativeTime(log.createdAt)}</time></article>)}</div> : <div className="px-6 py-16 text-center text-sm text-ink-muted">Chưa có thao tác quản trị nào.</div>}</section>;
}

function BanDialog({ user, busy, onClose, onSubmit }: { user: AdminUser; busy: boolean; onClose: () => void; onSubmit: (reason: string, bannedUntil?: string) => Promise<void> }) {
    const [reason, setReason] = useState("");
    const [duration, setDuration] = useState("permanent");
    const [localError, setLocalError] = useState<string | null>(null);
    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!reason.trim()) { setLocalError("Hãy nhập lý do khóa tài khoản."); return; }
        const days = duration === "permanent" ? 0 : Number(duration);
        const bannedUntil = days ? new Date(Date.now() + days * 86_400_000).toISOString() : undefined;
        setLocalError(null);
        try { await onSubmit(reason.trim(), bannedUntil); } catch (error) { setLocalError(messageFromError(error)); }
    };
    return <div className="fixed inset-0 z-[var(--z-overlay)] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}><form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="ban-title" className="w-full max-w-md rounded-xl border border-line-strong bg-surface-raised p-6 shadow-pop"><div className="flex items-start justify-between"><div><h2 id="ban-title" className="text-lg font-bold text-ink">Khóa tài khoản</h2><p className="mt-1 text-sm text-ink-muted">{user.firstName} {user.lastName} · {user.email}</p></div><button type="button" disabled={busy} onClick={onClose} aria-label="Đóng"><X className="size-5 text-ink-subtle" /></button></div><label className="mt-5 block text-sm font-semibold text-ink">Lý do<textarea autoFocus required value={reason} onChange={(event) => setReason(event.target.value)} rows={3} placeholder="Mô tả lý do khóa tài khoản…" className="mt-1.5 w-full resize-none rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-line" /></label><label className="mt-4 block text-sm font-semibold text-ink">Thời hạn<select value={duration} onChange={(event) => setDuration(event.target.value)} className="mt-1.5 h-10 w-full rounded border border-line-strong bg-surface px-3 text-sm font-normal outline-none focus:border-brand"><option value="1">1 ngày</option><option value="7">7 ngày</option><option value="30">30 ngày</option><option value="permanent">Vô thời hạn</option></select></label>{localError && <p role="alert" className="mt-3 text-sm font-medium text-danger-ink">{localError}</p>}<div className="mt-6 flex justify-end gap-2"><Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Hủy</Button><Button type="submit" variant="danger" loading={busy}><Ban className="size-4" />Khóa tài khoản</Button></div></form></div>;
}
