import { msg } from "@/lib/i18n";

/** Advice for the messages authors meet most; the first match wins. */
const HINTS: [RegExp, string][] = [
    [/^Undefined control sequence/, msg("This command does not exist. Check its spelling, or load the package that defines it with \\usepackage.")],
    [/^Too many }'s/, msg("There is a closing } without its opening {. Check the braces on this line.")],
    [/^(?:Missing } inserted|Extra }, or forgotten|Runaway argument|Paragraph ended before|File ended while scanning)/, msg("A { or } is probably missing. Check the braces on this line and just above it.")],
    [/^(?:Missing \$ inserted|Display math should end with)/, msg("Math is not opened or closed properly. Put formulas between $…$, and write \\_ or \\^{} for these characters in normal text.")],
    [/^File `' not found/, msg("The file name is empty. Put a file name between the braces.")],
    [/File `[^']*\.(?:sty|cls)' not found/, msg("This package or class is not available on the server. Check its name, or add the file to the project.")],
    [/File `[^']*' not found/, msg("The file is not in the project. Check its name and folder, including upper and lower case.")],
    [/^(?:Unicode character|Command \\(?:dj|DJ) unavailable)/, msg("The current font setup cannot print this character. For Vietnamese, add \\usepackage[utf8]{vietnam} to the preamble.")],
    [/^Missing \\begin{document}/, msg("There is content before \\begin{document}. Move it below that line, or remove the stray text from the preamble.")],
    [/^\\begin{.*} (?:on input line \d+ )?ended by \\end{/, msg("The \\begin and \\end names do not match. Close each environment with the same name, in the right order.")],
    [/^Environment .* undefined/, msg("This environment does not exist. Check its spelling, or load the package that defines it with \\usepackage.")],
    [/^(?:Misplaced alignment tab|Extra alignment tab)/, msg("There is an extra &. Match the number of columns in the table, or write \\& for a normal ampersand.")],
    [/^Option clash for package/, msg("This package is loaded twice with different options. Keep a single \\usepackage for it.")],
    [/^Command .* already defined/, msg("This name is already taken. Choose another name, or use \\renewcommand.")],
    [/^Reference `.*' .*undefined/, msg("No \\label has this name. Check the spelling of the reference.")],
    [/^Citation [`'].*' .*undefined/, msg("This key is not in the bibliography. Check the \\cite key and the .bib file.")],
];

export const latexErrorHint = (message: string): string | undefined =>
    HINTS.find(([pattern]) => pattern.test(message))?.[1];
