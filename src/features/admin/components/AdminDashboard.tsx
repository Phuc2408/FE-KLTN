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
import { useConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyTableHeader } from "@/components/ui/EmptyTableHeader";
import { paginate } from "@/components/ui/Pagination";
import { TablePagination } from "@/components/ui/TablePagination";
import { Select, type SelectOption } from "@/components/ui/Select";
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
import { msg, useT } from "@/lib/i18n";

type View = "accounts" | "audit";

/** Ten rows keep the table within one screen next to the statistics. */
export const ACCOUNTS_PER_PAGE = 10;

const STATUS_FILTERS: SelectOption<AccountStatus | "all">[] = [
    { value: "all", label: msg("All statuses") },
    { value: "active", label: msg("Active") },
    { value: "banned", label: msg("Banned") },
];

const ROLE_FILTERS: SelectOption<AccountRole | "all">[] = [
    { value: "all", label: msg("All roles") },
    { value: "user", label: ACCOUNT_ROLE_LABELS.user },
    { value: "admin", label: ACCOUNT_ROLE_LABELS.admin },
];

const BAN_DURATIONS: SelectOption<string>[] = [
    { value: "1", label: msg("1 day") },
    { value: "7", label: msg("7 days") },
    { value: "30", label: msg("30 days") },
    { value: "permanent", label: msg("Indefinitely") },
];

const messageFromError = (error: unknown) =>
    typeof error === "object" && error !== null && "message" in error
        ? String((error as { message: unknown }).message)
        : msg("The action could not be completed.");

const auditLabel: Record<AdminAuditLog["action"], string> = {
    "account.banned": msg("Banned the account"),
    "account.unbanned": msg("Unbanned the account"),
    "password_reset.requested": msg("Sent a password reset"),
    "sessions.revoked": msg("Revoked the sign-in sessions"),
};

export function AdminDashboard() {
    const { t, locale } = useT();
    const [view, setView] = useState<View>("accounts");
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [stats, setStats] = useState<AdminStats | null>(null);
    const [logs, setLogs] = useState<AdminAuditLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [banTarget, setBanTarget] = useState<AdminUser | null>(null);
    // The app's own dialog rather than the browser's, like every other confirmation.
    const { confirm, confirmDialog } = useConfirmDialog();
    const [query, setQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<AccountStatus | "all">("all");
    const [roleFilter, setRoleFilter] = useState<AccountRole | "all">("all");
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(ACCOUNTS_PER_PAGE);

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

    // A new search or filter starts again from the first page.
    const { currentPage, pageCount, pageItems } = paginate(filteredUsers, page, pageSize);
    const noAccounts = !loading && pageItems.length === 0;
    const firstShown = filteredUsers.length ? (currentPage - 1) * pageSize + 1 : 0;
    const lastShown = (currentPage - 1) * pageSize + pageItems.length;
    const changeQuery = (value: string) => { setQuery(value); setPage(1); };
    const changeStatus = (value: AccountStatus | "all") => { setStatusFilter(value); setPage(1); };
    const changeRole = (value: AccountRole | "all") => { setRoleFilter(value); setPage(1); };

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
        if (!(await confirm({
            title: t("Unban this account?"),
            subject: user.email,
            description: t("The account can sign in again right away."),
            confirmLabel: t("Unban"),
            tone: "default",
            icon: UserCheck,
        }))) return;
        setBusyId(user.id);
        setError(null);
        setNotice(null);
        try {
            await adminService.setAccountStatus(user.id, "active");
            await refreshAfterMutation();
            setNotice(t("Unbanned {email}.", { email: user.email }));
        } catch (actionError) {
            setError(messageFromError(actionError));
        } finally {
            setBusyId(null);
        }
    };

    const resetPassword = async (user: AdminUser) => {
        if (!(await confirm({
            title: t("Send a password reset link?"),
            subject: user.email,
            description: t("We email this address a link to set a new password. The link is valid for 30 minutes."),
            confirmLabel: t("Send link"),
            tone: "default",
            icon: KeyRound,
        }))) return;
        setBusyId(user.id);
        setError(null);
        setNotice(null);
        try {
            const response = await adminService.requestPasswordReset(user.id);
            await refreshAfterMutation();
            setNotice(t("Sent a reset link to {sentTo}; it is valid for 30 minutes.", { sentTo: response.sentTo }));
        } catch (actionError) {
            setError(messageFromError(actionError));
        } finally {
            setBusyId(null);
        }
    };

    const revokeSessions = async (user: AdminUser) => {
        if (!(await confirm({
            title: t("Sign out on every device?"),
            subject: user.email,
            description: t("Every session of this account ends, and it has to sign in again."),
            confirmLabel: t("Sign out everywhere"),
            icon: LogOut,
        }))) return;
        setBusyId(user.id);
        setError(null);
        setNotice(null);
        try {
            await adminService.revokeSessions(user.id);
            await refreshAfterMutation();
            setNotice(t("Revoked every sign-in session of {email}.", { email: user.email }));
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
            setNotice(t("Banned {email}.", { email }));
        } catch (actionError) {
            setError(messageFromError(actionError));
            throw actionError;
        } finally {
            setBusyId(null);
        }
    };

    const actionsFor = (user: AdminUser) => (
        <>
            {user.status === "active" ? (
                <ActionButton disabled={user.role === "admin" || busyId === user.id} icon={Ban} label={t("Ban {email}", { email: user.email })} tone="danger" onClick={() => setBanTarget(user)} />
            ) : (
                <ActionButton disabled={busyId === user.id} icon={RotateCcw} label={t("Unban {email}", { email: user.email })} onClick={() => void unban(user)} />
            )}
            <ActionButton disabled={busyId === user.id} icon={KeyRound} label={t("Send a password reset to {email}", { email: user.email })} onClick={() => void resetPassword(user)} />
            <ActionButton disabled={busyId === user.id} icon={LogOut} label={t("Revoke the sessions of {email}", { email: user.email })} onClick={() => void revokeSessions(user)} />
            {busyId === user.id && <Loader2 className="ml-1 size-4 animate-spin text-brand" aria-hidden />}
        </>
    );

    return (
        <>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-ink">{t("Account management")}</h1>
                    <p className="mt-1 text-sm text-ink-muted">{t("Control access and the security actions on user accounts.")}</p>
                </div>
                <div className="inline-flex w-fit rounded-lg border border-line bg-surface p-1">
                    <ViewButton active={view === "accounts"} icon={Users} onClick={() => setView("accounts")}>{t("Accounts")}</ViewButton>
                    <ViewButton active={view === "audit"} icon={History} onClick={() => setView("audit")}>{t("Audit log")}</ViewButton>
                </div>
            </div>

            {error && (
                <div role="alert" className="mt-5 flex items-start justify-between gap-3 rounded-lg border border-danger-line bg-danger-soft px-4 py-3 text-sm font-medium text-danger-ink">
                    <span>{t(error)}</span>
                    <button type="button" onClick={() => setError(null)} aria-label={t("Dismiss the error")}><X className="size-4" /></button>
                </div>
            )}
            {notice && (
                <div role="status" className="mt-5 flex items-center justify-between gap-3 rounded-lg border border-brand-line bg-brand-soft px-4 py-3 text-sm font-medium text-brand-soft-ink">
                    <span className="flex items-center gap-2"><CheckCircle2 className="size-4" aria-hidden />{t(notice)}</span>
                    <button type="button" onClick={() => setNotice(null)} aria-label={t("Dismiss")}><X className="size-4" /></button>
                </div>
            )}

            {view === "accounts" ? (
                <>
                    <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={t("Account statistics")}>
                        <StatCard label={t("Total accounts")} value={stats?.totalUsers} icon={Users} />
                        <StatCard label={t("Active")} value={stats?.activeUsers} icon={UserCheck} tone="success" />
                        <StatCard label={t("Banned")} value={stats?.bannedUsers} icon={Ban} tone="danger" />
                        <StatCard label={t("Administrators")} value={stats?.administrators} icon={ShieldCheck} />
                    </section>

                    <section className="mt-6 rounded-xl border border-line-strong bg-surface shadow-sm">
                        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
                            <label className="relative min-w-0 flex-1">
                                <span className="sr-only">{t("Search accounts")}</span>
                                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
                                <input type="search" value={query} onChange={(event) => changeQuery(event.target.value)} placeholder={t("Search by name or email…")} className="h-10 w-full rounded-lg border border-line-strong bg-surface pl-9 pr-3 text-sm outline-none transition-colors hover:border-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand-line" />
                            </label>
                            <Select value={statusFilter} onChange={changeStatus} options={STATUS_FILTERS.map((option) => ({ ...option, label: t(option.label) }))} label={t("Filter by status")} className="w-full sm:w-44" />
                            <Select value={roleFilter} onChange={changeRole} options={ROLE_FILTERS.map((option) => ({ ...option, label: t(option.label) }))} label={t("Filter by role")} className="w-full sm:w-40" />
                        </div>

                        {/* With no accounts to list, the heading band and its rule stay, without the column names;
                            phones, which list accounts as cards, have no heading band to keep. */}
                        {noAccounts && <div className="hidden md:block"><EmptyTableHeader /></div>}
                        {noAccounts && (
                            // The same empty message as the project list: an icon, what is missing, and what to try.
                            <div className="flex flex-col items-center px-6 py-16 text-center">
                                <span className="grid size-14 place-items-center rounded-xl border border-chrome-line bg-band text-ink-subtle">
                                    <Search className="size-6" aria-hidden />
                                </span>
                                <p className="mt-4 text-sm font-semibold text-ink">{t("No accounts match")}</p>
                                <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-ink-muted">{t("Try another search or filter.")}</p>
                            </div>
                        )}

                        {!noAccounts && <div className="scrollbar-slim hidden overflow-x-auto md:block">
                            <table className="w-full min-w-[860px] text-left">
                                <thead className="border-b border-chrome-line bg-band text-[11px] font-semibold uppercase tracking-wider text-chrome-ink">
                                    <tr className="whitespace-nowrap">
                                        <th scope="col" className="px-5 py-3.5">{t("Account")}</th>
                                        <th scope="col" className="w-32 px-5 py-3.5 text-center">{t("Role")}</th>
                                        <th scope="col" className="w-40 px-5 py-3.5 text-center">{t("Status")}</th>
                                        <th scope="col" className="w-44 px-5 py-3.5 text-center">{t("Last sign-in")}</th>
                                        <th scope="col" className="w-36 px-5 py-3.5 text-right"><span className="sr-only">{t("Actions")}</span></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                    {loading ? (
                                        Array.from({ length: 4 }).map((_, index) => <UserSkeleton key={index} />)
                                    ) : (
                                        pageItems.map((user) => (
                                            <tr key={user.id} className="transition-colors hover:bg-row-highlight">
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-soft-ink">{getInitials(user.firstName, user.lastName)}</span>
                                                        <div className="min-w-0">
                                                            <p className="truncate font-semibold text-ink">{user.firstName} {user.lastName}</p>
                                                            <p className="truncate text-xs text-ink-muted">{user.email}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4 text-center"><RoleBadge role={user.role} /></td>
                                                <td className="px-5 py-4 text-center">
                                                    <StatusBadge user={user} />
                                                    {user.banReason && <p className="mx-auto mt-1 max-w-40 truncate text-[11px] text-ink-subtle" title={user.banReason}>{user.banReason}</p>}
                                                </td>
                                                <td className="whitespace-nowrap px-5 py-4 text-center text-sm text-ink-muted">{formatRelativeTime(user.lastLoginAt, locale)}</td>
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center justify-end gap-1">{actionsFor(user)}</div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>}

                        {!noAccounts && <div className="divide-y divide-line md:hidden">
                            {loading ? (
                                Array.from({ length: 4 }).map((_, index) => (
                                    <div key={index} className="animate-shimmer p-4">
                                        <span className="block h-10 w-56 max-w-full rounded bg-canvas-accent" />
                                        <span className="mt-3 block h-8 w-full rounded bg-canvas-accent" />
                                    </div>
                                ))
                            ) : (
                                pageItems.map((user) => (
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
                                            <span className="text-xs text-ink-subtle">{formatRelativeTime(user.lastLoginAt, locale)}</span>
                                        </div>
                                        {user.banReason && (
                                            <p className="mt-2 rounded bg-danger-soft px-2.5 py-2 text-xs text-danger-ink">{user.banReason}</p>
                                        )}

                                        <div className="mt-3 flex items-center justify-end gap-1 border-t border-line pt-3">{actionsFor(user)}</div>
                                    </article>
                                ))
                            )}
                        </div>}

                        {/* Stays under an empty list too, at page 1 of 1, like the rest of the table's frame. */}
                        {!loading && (
                            <TablePagination
                                page={currentPage}
                                pageCount={pageCount}
                                onPageChange={setPage}
                                pageSize={pageSize}
                                onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
                                summary={filteredUsers.length
                                    ? filteredUsers.length !== users.length
                                        ? t("Showing {first}–{last} of {total} ({all} in total) accounts", { first: firstShown, last: lastShown, total: filteredUsers.length, all: users.length })
                                        : t("Showing {first}–{last} of {total} accounts", { first: firstShown, last: lastShown, total: filteredUsers.length })
                                    : t("No accounts to show")}
                            />
                        )}
                    </section>
                </>
            ) : (
                <AuditLog logs={logs} loading={loading} />
            )}

            {confirmDialog}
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
    const { t } = useT();
    return <span className={cn("inline-flex whitespace-nowrap rounded px-2 py-1 text-xs font-semibold", role === "admin" ? "bg-brand-soft text-brand-soft-ink" : "bg-canvas-accent text-ink-muted")}>{t(ACCOUNT_ROLE_LABELS[role])}</span>;
}

function StatusBadge({ user }: { user: AdminUser }) {
    const { t } = useT();
    const until = user.bannedUntil ? t(" until {value}", { value: new Date(user.bannedUntil).toLocaleDateString("en-GB") }) : "";
    return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", user.status === "active" ? "bg-brand-soft text-brand-soft-ink" : "bg-danger-soft text-danger-ink")}>{user.status === "active" ? t("Active") : `Banned${until}`}</span>;
}

function ActionButton({ icon: Icon, label, onClick, disabled = false, tone = "default" }: { icon: typeof Ban; label: string; onClick: () => void; disabled?: boolean; tone?: "default" | "danger" }) {
    return <button type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick} className={cn("grid size-8 cursor-pointer place-items-center rounded transition-colors disabled:opacity-35", tone === "danger" ? "text-ink-subtle hover:bg-danger-soft hover:text-danger-ink" : "text-ink-subtle hover:bg-brand-soft hover:text-brand")}><Icon className="size-[17px]" aria-hidden /></button>;
}

function UserSkeleton() {
    return <tr className="animate-shimmer"><td className="px-5 py-4"><span className="block h-9 w-52 rounded bg-canvas-accent" /></td><td className="px-5 py-4"><span className="mx-auto block h-6 w-14 rounded bg-canvas-accent" /></td><td className="px-5 py-4"><span className="mx-auto block h-6 w-20 rounded bg-canvas-accent" /></td><td className="px-5 py-4"><span className="mx-auto block h-4 w-24 rounded bg-canvas-accent" /></td><td /></tr>;
}

function AuditLog({ logs, loading }: { logs: AdminAuditLog[]; loading: boolean }) {
    const { t, locale } = useT();
    return <section className="mt-6 overflow-hidden rounded-xl border border-line-strong bg-surface shadow-sm"><div className="border-b border-line px-5 py-4"><h2 className="font-bold text-ink">{t("Administration log")}</h2><p className="mt-1 text-[13px] text-ink-muted">{t("Sensitive actions are recorded so they can be traced.")}</p></div>{loading ? <div className="flex min-h-48 items-center justify-center"><Loader2 className="size-5 animate-spin text-brand" /></div> : logs.length ? <div className="divide-y divide-line">{logs.map((log) => <article key={log.id} className="flex gap-3 px-5 py-4"><span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-canvas-accent text-brand"><History className="size-4" /></span><div className="min-w-0 flex-1"><p className="text-sm text-ink"><strong>{log.actorName}</strong> · {t(auditLabel[log.action])} · <strong>{log.targetName}</strong></p><p className="mt-0.5 text-xs text-ink-muted">{log.targetEmail}{log.detail ? ` · ${log.detail}` : ""}</p></div><time className="shrink-0 text-xs text-ink-subtle" dateTime={log.createdAt}>{formatRelativeTime(log.createdAt, locale)}</time></article>)}</div> : <div className="px-6 py-16 text-center text-sm text-ink-muted">{t("No administration actions yet.")}</div>}</section>;
}

function BanDialog({ user, busy, onClose, onSubmit }: { user: AdminUser; busy: boolean; onClose: () => void; onSubmit: (reason: string, bannedUntil?: string) => Promise<void> }) {
    const { t } = useT();
    const [reason, setReason] = useState("");
    const [duration, setDuration] = useState("permanent");
    const [localError, setLocalError] = useState<string | null>(null);
    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!reason.trim()) { setLocalError(t("Enter a reason for the ban.")); return; }
        const days = duration === "permanent" ? 0 : Number(duration);
        const bannedUntil = days ? new Date(Date.now() + days * 86_400_000).toISOString() : undefined;
        setLocalError(null);
        try { await onSubmit(reason.trim(), bannedUntil); } catch (error) { setLocalError(messageFromError(error)); }
    };
    return <div className="fixed inset-0 z-[var(--z-overlay)] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}><form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="ban-title" className="w-full max-w-md rounded-xl border border-line-strong bg-surface-raised p-6 shadow-pop"><div className="flex items-start justify-between"><div><h2 id="ban-title" className="text-lg font-bold text-ink">{t("Ban account")}</h2><p className="mt-1 text-sm text-ink-muted">{user.firstName} {user.lastName} · {user.email}</p></div><button type="button" disabled={busy} onClick={onClose} aria-label={t("Close")}><X className="size-5 text-ink-subtle" /></button></div><label className="mt-5 block text-sm font-semibold text-ink">{t("Reason")}<textarea autoFocus required value={reason} onChange={(event) => setReason(event.target.value)} rows={3} placeholder={t("Describe why the account is banned…")} className="mt-1.5 w-full resize-none rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-line" /></label><div className="mt-4"><p className="text-sm font-semibold text-ink">{t("Duration")}</p><Select value={duration} onChange={setDuration} options={BAN_DURATIONS.map((option) => ({ ...option, label: t(option.label) }))} label={t("Ban duration")} className="mt-1.5" /></div>{localError && <p role="alert" className="mt-3 text-sm font-medium text-danger-ink">{t(localError)}</p>}<div className="mt-6 flex justify-end gap-2"><Button type="button" variant="secondary" disabled={busy} onClick={onClose}>{t("Cancel")}</Button><Button type="submit" variant="danger" loading={busy}><Ban className="size-4" />{t("Ban account")}</Button></div></form></div>;
}
