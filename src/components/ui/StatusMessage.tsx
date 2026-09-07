import { CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/cn";

interface StatusMessageProps {
    type: "success" | "error" | null;
    text?: string;
    className?: string;
}

export const StatusMessage = ({ type, text, className }: StatusMessageProps) => {
    if (!text || !type) {
        return null;
    }

    const isSuccess = type === "success";
    const Icon = isSuccess ? CheckCircle2 : AlertCircle;

    return (
        <div
            role={isSuccess ? "status" : "alert"}
            className={cn(
                "flex animate-fade-in items-start gap-2.5 rounded-lg border px-3.5 py-3 text-[13px] font-medium",
                isSuccess
                    ? "border-brand-line bg-brand-soft text-brand-soft-ink"
                    : "border-danger-line bg-danger-soft text-danger-ink",
                className
            )}
        >
            <Icon className="mt-px size-4 shrink-0" aria-hidden />
            <span className="leading-snug">{text}</span>
        </div>
    );
};
