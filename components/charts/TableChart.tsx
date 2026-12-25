import type { ChartOf } from "@/lib/exhbt/charts";
import { keptWhole, mayScroll, tableLetters } from "./table-letters";

const looksNumeric = (s: string) => /^[-+−]?[£$€]?\s?\d[\d,]*(\.\d+)?\s?(%|[a-z]{1,4})?$/i.test(s.trim());

/**
 * A small table (up to 5 columns and 6 rows). It is already the data, so unlike the other kinds
 * it is a real table, read as one by screen readers, with no hidden copy. Figures are set right
 * in tabular numbers; the highlighted row sits on the wash tint. A heading or a cell breaks only
 * between words, so a table with long ones is set smaller, and scrolls in its own box if it still
 * doesn't fit a phone.
 */
export function TableChart({ data }: { data: ChartOf<"table"> }) {
  const c = data, letters = tableLetters(c.columns, c.rows);
  return (
    <figure className="m-0" data-chart>
      <div className="overflow-x-auto print:overflow-visible" {...(mayScroll(letters, c.columns.length) ? { tabIndex: 0, role: "group", "aria-label": c.title } : {})}>
        <table className={`w-full border-collapse [overflow-wrap:break-word] print:[overflow-wrap:anywhere] ${letters > 28 ? "text-[0.8rem] sm:text-[0.85rem]" : "text-[0.85rem]"}`}>
          <caption className="mb-3 text-left text-sm font-semibold text-ink">{c.title}</caption>
          <thead>
            <tr className="border-b border-ink">
              {c.columns.map((h, k) => (
                <th key={k} scope="col" className={`py-1.5 pr-3 align-bottom text-xs font-semibold text-graphite last:pr-0 ${k > 0 ? "text-right" : "text-left"}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {c.rows.map((r, j) => (
              <tr key={j} className={`border-b border-line ${j === c.highlight ? "bg-wash font-semibold" : ""}`}>
                {c.columns.map((_, k) => {
                  const cell = r[k] ?? "";
                  const cls = `py-1.5 pr-3 last:pr-0 ${k > 0 && looksNumeric(cell) ? "text-right font-mono" : k > 0 ? "text-right" : "text-left"}`;
                  return k === 0 ? (
                    <th key={k} scope="row" className={`${cls} font-normal text-ink ${j === c.highlight ? "font-semibold" : ""}`}>
                      {cell}
                    </th>
                  ) : (
                    <td key={k} className={cls}>
                      {keptWhole(cell)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
