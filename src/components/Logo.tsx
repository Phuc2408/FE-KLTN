import Image from "next/image";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";

/** The lab wordmark exactly as ftisu.vn serves it, so the two sites open with
 *  the same mark in the same corner. Kept at its native 453×176 ratio. */
const LOGO_SRC = "/ftisu-logo.jpg";

const SIZES = {
    sm: { img: "h-6", name: "text-[12px]", sub: "text-[9px]" },
    md: { img: "h-8", name: "text-[13px]", sub: "text-[10px]" },
    // The header lockup steps down on phones, where the row is tightest.
    lg: { img: "h-8 sm:h-10", name: "text-[13px] sm:text-sm", sub: "text-[11px]" },
} as const;

interface LogoProps {
    size?: keyof typeof SIZES;
    /** Hides the product lockup, leaving just the lab mark. */
    markOnly?: boolean;
    subtitle?: string;
    className?: string;
}

/**
 * FTISU lab mark + the product name it belongs to. The divider-and-label
 * pattern is the usual way an institution signs a sub-product: the visitor
 * reads the lab first and the tool second, which is the relationship this app
 * has with ftisu.vn.
 */
export const Logo = ({ size = "md", markOnly = false, subtitle, className }: LogoProps) => {
    const { t } = useT();
    const scale = SIZES[size];

    return (
        <span className={cn("flex items-center gap-2.5", className)}>
            <Image
                src={LOGO_SRC}
                alt={t("FTISU Research Lab")}
                width={453}
                height={176}
                /* The header lockup is above the fold on every page; the smaller
                   in-app variants are not, so they load normally. */
                priority={size === "lg"}
                className={cn("w-auto", scale.img)}
            />

            {markOnly ? (
                <span className="sr-only">{t("LaTeX Studio")}</span>
            ) : (
                <>
                    <span className="h-6 w-px shrink-0 bg-chrome-line" aria-hidden />
                    <span className="flex flex-col leading-none">
                        <span className={cn("font-semibold tracking-tight text-ink", scale.name)}>{t("LaTeX Studio")}</span>
                        {subtitle && (
                            <span
                                className={cn(
                                    "mt-1 font-semibold uppercase tracking-[0.08em] text-chrome-ink-subtle",
                                    scale.sub
                                )}
                            >
                                {subtitle}
                            </span>
                        )}
                    </span>
                </>
            )}
        </span>
    );
};
