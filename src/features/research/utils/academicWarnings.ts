import { msg } from "@/lib/i18n";
/** What the verifier's warnings on a suggestion mean, in the writer's words. */
const WARNING_LABELS: Record<string, string> = {
    certainty_strengthening: msg("May make a stronger claim than the original"),
    low_entailment: msg("May change the meaning; read it carefully"),
};

export const warningLabel = (warning: string) => WARNING_LABELS[warning] ?? `Check: ${warning.replace(/_/g, ' ')}`;
