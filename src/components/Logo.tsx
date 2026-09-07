import { cn } from "@/lib/cn";

const SIZES = {
    sm: { box: "h-7 w-7 rounded-lg text-[13px]", title: "text-sm", sub: "text-[9px]" },
    md: { box: "h-9 w-9 rounded-xl text-base", title: "text-[15px]", sub: "text-[10px]" },
    lg: { box: "h-11 w-11 rounded-2xl text-lg", title: "text-lg", sub: "text-[11px]" },
} as const;

interface LogoProps {
    size?: keyof typeof SIZES;
    /** Hides the wordmark, leaving just the glyph. */
    markOnly?: boolean;
    subtitle?: string;
    className?: string;
}

export const Logo = ({ size = "md", markOnly = false, subtitle, className }: LogoProps) => {
    const scale = SIZES[size];

    return (
        <span className={cn("flex items-center gap-2.5", className)}>
            <span
                className={cn(
                    "grid shrink-0 place-items-center bg-gradient-to-br from-brand to-brand-hover font-serif font-bold text-brand-ink shadow-soft",
                    scale.box
                )}
                aria-hidden
            >
                T
            </span>

            {markOnly && <span className="sr-only">LaTeX Studio</span>}

            {!markOnly && (
                <span className="flex flex-col leading-none">
                    <span className={cn("font-semibold tracking-tight text-ink", scale.title)}>
                        LaTeX Studio
                    </span>
                    {subtitle && (
                        <span className={cn("mt-1 font-medium uppercase tracking-[0.14em] text-ink-subtle", scale.sub)}>
                            {subtitle}
                        </span>
                    )}
                </span>
            )}
        </span>
    );
};
