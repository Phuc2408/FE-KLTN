export type ClassValue = string | false | null | undefined;

/**
 * Joins class names, dropping falsy entries so conditional classes can be
 * written inline. Caller-supplied classes are expected to come last.
 */
export const cn = (...classes: ClassValue[]) => classes.filter(Boolean).join(" ");
