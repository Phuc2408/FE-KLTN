import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/cn";
import { msg, useT } from "@/lib/i18n";

const ICON_CLASS =
    "col-start-1 row-start-1 size-[18px] transition-[opacity,scale] duration-200 ease-out";
const SHOWN_ICON = "scale-100 opacity-100";
const FADED_ICON = "scale-75 opacity-0";

/**
 * Trailing button for a password field. The icon shows the field's current
 * state: a crossed-out eye while the password is hidden, an open eye while it
 * is visible. The label names what a click will do. Both icons stay mounted so
 * they can cross-fade.
 */
export const PasswordToggle = ({
    visible,
    onToggle,
    fieldName = msg("password"),
}: {
    visible: boolean;
    onToggle: () => void;
    /** Tells the toggles apart for screen readers when a form has several. */
    fieldName?: string;
}) => {
    const { t } = useT();
    return (
    <button
        type="button"
        onClick={onToggle}
        aria-label={visible ? t("Hide {field}", { field: t(fieldName) }) : t("Show {field}", { field: t(fieldName) })}
        className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
    >
        <EyeOff className={cn(ICON_CLASS, visible ? FADED_ICON : SHOWN_ICON)} aria-hidden />
        <Eye className={cn(ICON_CLASS, visible ? SHOWN_ICON : FADED_ICON)} aria-hidden />
    </button>
);
};
