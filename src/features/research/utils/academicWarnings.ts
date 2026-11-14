/** What the verifier's warnings on a suggestion mean, in the writer's words. */
const WARNING_LABELS: Record<string, string> = {
    certainty_strengthening: 'Có thể làm câu khẳng định mạnh hơn bản gốc',
    low_entailment: 'Có thể làm đổi ý câu, hãy đọc kỹ',
};

export const warningLabel = (warning: string) => WARNING_LABELS[warning] ?? `Cần kiểm tra: ${warning.replace(/_/g, ' ')}`;
