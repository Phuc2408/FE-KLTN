import { cn } from "@/lib/cn";

const VARIANTS = {
    primary:
        "bg-brand text-brand-ink shadow-soft hover:bg-brand-hover active:bg-brand-active",
    secondary:
        "bg-surface text-ink border border-line-strong hover:bg-surface-muted hover:border-ink-subtle",
    ghost: "text-ink-muted hover:bg-surface-muted hover:text-ink",
    // Ink colour flips per theme: white on the dark-mode red is only 2.77:1.
    danger: "bg-danger text-danger-fg shadow-soft hover:brightness-110",
} as const;

const SIZES = {
    sm: "h-8 gap-1.5 rounded-lg px-3 text-[13px]",
    md: "h-10 gap-2 rounded-lg px-4 text-sm",
    lg: "h-11 gap-2 rounded-xl px-5 text-sm",
} as const;

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    loading?: boolean;
    variant?: keyof typeof VARIANTS;
    size?: keyof typeof SIZES;
    fullWidth?: boolean;
    children: React.ReactNode;
}

export const Button = ({
    loading = false,
    variant = "primary",
    size = "md",
    fullWidth = false,
    className,
    children,
    ...props
}: ButtonProps) => (
    <button
        {...props}
        disabled={loading || props.disabled}
        aria-busy={loading || undefined}
        className={cn(
            "inline-flex cursor-pointer items-center justify-center font-medium transition-all duration-150",
            "disabled:pointer-events-none disabled:opacity-55",
            "active:scale-[0.985]",
            VARIANTS[variant],
            SIZES[size],
            fullWidth && "w-full",
            className
        )}
    >
        {loading && (
            <span
                className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent opacity-80"
                aria-hidden
            />
        )}
        {children}
    </button>
);
