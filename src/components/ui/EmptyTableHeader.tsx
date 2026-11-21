/**
 * Where a table's column names sit, left blank while there are no rows: the
 * light heading band and the rule under it stay, so an empty list keeps the
 * table's shape, but no names hang over nothing. As tall as a real heading row
 * (py-3.5 around an 11px line), so the page does not jump when rows arrive.
 */
export function EmptyTableHeader() {
    return (
        <div aria-hidden className="border-b border-chrome-line bg-band py-3.5 text-[11px] font-semibold">
            &nbsp;
        </div>
    );
}
