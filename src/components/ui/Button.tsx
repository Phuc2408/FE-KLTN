import { cn } from "@/lib/cn";

/* Button shapes copied from ftisu.vn: a solid primary that dims on hover
   (`hover:opacity-90`) rather than shifting colour, a hairline outline
   secondary, and no lift or scale on press. */
const VARIANTS = {
    primary: "bg-brand text-brand-ink hover:opacity-90",
    secondary:
        "border border-line-strong bg-surface text-ink hover:border-brand hover:bg-canvas-accent",
    ghost: "text-ink-muted hover:bg-canvas-accent hover:text-brand",
    danger: "bg-danger text-danger-fg hover:opacity-90",
} as const;

/* ftisu.vn uses a 4px radius on the compact chrome buttons in its nav and an
   8px radius on the larger buttons that sit inside forms. */
const SIZES = {
    sm: "h-8 gap-1.5 rounded px-3 text-[13px] font-medium",
    md: "h-10 gap-2 rounded px-4 text-sm font-medium",
    lg: "h-11 gap-2 rounded-lg px-6 text-sm font-semibold",
} as const;

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    ref?: React.Ref<HTMLButtonElement>;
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
            "inline-flex cursor-pointer items-center justify-center transition-all duration-200",
            "disabled:pointer-events-none disabled:opacity-55",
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
