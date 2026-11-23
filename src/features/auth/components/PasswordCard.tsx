'use client';

import type { ReactNode } from 'react';
import { KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { PASSWORD_SECTION_ID } from '../utils/passwordSection';
import { msg, useT } from '@/lib/i18n';

type Status = { type: 'success' | 'error' | null; text: string };

/**
 * The profile's password card, for a local or an FTISU account: the current
 * password on its own row and the new one with its confirmation side by side,
 * then the button and where to go when the current password is forgotten.
 * Anything else about how the account signs in follows under a divider.
 */
export function PasswordCard({
    title = msg("Password"),
    description,
    onSubmit,
    saving,
    submitLabel = msg("Change password"),
    forgot,
    status,
    children,
}: {
    title?: string;
    description: string;
    onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
    saving: boolean;
    submitLabel?: string;
    /** A link for a forgotten current password; the reset itself happens elsewhere. */
    forgot?: ReactNode;
    status: Status;
    children?: ReactNode;
}) {
    const { t } = useT();
    return (
        <section
            id={PASSWORD_SECTION_ID}
            aria-labelledby={`${PASSWORD_SECTION_ID}-title`}
            // Stops clear of a sticky page header when one covers the scroller, as in the admin frame.
            className="scroll-mt-[calc(var(--sticky-header,0px)+1.5rem)] rounded-xl border border-line-strong bg-surface p-5 shadow-sm sm:p-7"
        >
            <h2 id={`${PASSWORD_SECTION_ID}-title`} className="flex items-center gap-2 text-lg font-semibold text-ink">
                <KeyRound className="size-5 text-brand" aria-hidden /> {t(title)}
            </h2>
            <p className="mt-1 text-[13px] text-ink-muted">{t(description)}</p>

            <form onSubmit={onSubmit} className="mt-5">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Input name="current_password" label={t("Current password")} type="password" autoComplete="current-password" required />
                    <Input wrapperClassName="sm:col-start-1" name="new_password" label={t("New password")} type="password" autoComplete="new-password" minLength={8} required />
                    <Input name="confirm_password" label={t("Confirm the new password")} type="password" autoComplete="new-password" minLength={8} required />
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <Button type="submit" loading={saving}>{t(submitLabel)}</Button>
                    {forgot}
                </div>
            </form>
            <StatusMessage type={status.type} text={status.text} />

            {children && <div className="mt-6 border-t border-line pt-5">{children}</div>}
        </section>
    );
}
