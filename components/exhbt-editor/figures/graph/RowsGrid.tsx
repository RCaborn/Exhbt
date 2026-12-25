"use client";

import { Fragment, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PLOT_LIMITS, type PlotData, type Recipe } from "@/lib/graphs/recipe";
import { cellText, gridCols, rowsSaid } from "./edit";
import { useTyped } from "./typed";

/** Rows drawn at first: enough for any table a write-up holds, few enough that a long one opens at once. */
const FIRST = 24;

/** The rows a graph is drawn from, as a grid to type in. Each cell goes through the graph's own check before it is kept. */
export function RowsGrid({ recipe, rows, setCell, removeRow, addRow }: { recipe: Recipe; rows: PlotData; setCell: (col: string, i: number, text: string, first: boolean) => string; removeRow: (i: number) => void; addRow: () => void }) {
  const [all, setAll] = useState(false);
  const cols = gridCols(recipe, rows);
  const says = useMemo(() => rowsSaid(recipe, rows), [recipe, rows]);
  // A row there is something to say about is never behind "Show all".
  const n = all || says.slice(FIRST).some(Boolean) ? rows.rows : Math.min(rows.rows, FIRST);
  return (
    <div>
      <div className="xe-graph-grid">
        <table>
          <caption className="sr-only">The graph&apos;s numbers</caption>
          <thead>
            <tr>
              {cols.map(({ col: c, name }) => (
                <th key={c.name} scope="col">
                  {name}
                  {c.unit ? <span className="font-normal">, {c.unit}</span> : null}
                </th>
              ))}
              <th scope="col">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: n }, (_, i) => (
              <Fragment key={i}>
              <tr>
                {cols.map(({ col: c, name }) => (
                  <td key={c.name}>
                    <Cell label={`Row ${i + 1}, ${name}`} text={cellText(c, i)} number={!c.levels && c.type !== "date" && !!c.v} plain={!c.say} send={(t, first) => setCell(c.name, i, t, first)} />
                  </td>
                ))}
                <td>
                  <Button size="sm" label={`Remove row ${i + 1}`} disabled={rows.rows <= 2} onClick={() => removeRow(i)}>
                    <X aria-hidden size={14} strokeWidth={2.25} />
                  </Button>
                </td>
              </tr>
              {says[i] && (
                <tr>
                  <td colSpan={cols.length + 1} className="pb-2 text-sm">
                    <span className="sticky left-0 block w-max max-w-[min(26rem,80vw)]">{`Row ${i + 1}: ${says[i]}`}</span>
                  </td>
                </tr>
              )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {n < rows.rows && (
          <Button size="sm" onClick={() => setAll(true)}>
            {`Show all ${rows.rows} rows`}
          </Button>
        )}
        <Button
          size="sm"
          disabled={rows.rows >= PLOT_LIMITS.inlineRows}
          label="Add a row"
          onClick={() => {
            setAll(true);
            addRow();
          }}
        >
          <Plus aria-hidden size={14} strokeWidth={2.25} /> Add a row
        </Button>
      </div>
    </div>
  );
}

/** `plain` is a column of bare numbers. One typed as "25:02" or "£1.2m" needs the letters and signs a phone's number keys leave out. */
function Cell({ label, text, number, plain, send }: { label: string; text: string; number: boolean; plain: boolean; send: (t: string, first: boolean) => string }) {
  const { value, why, type, leave } = useTyped(text, (a, b) => a.trim() === b.trim(), send);
  return (
    <>
      <input aria-label={label} inputMode={number && plain ? "decimal" : undefined} className={`field ${number ? "font-mono" : ""}`} value={value} aria-invalid={why ? true : undefined} onChange={(e) => type(e.target.value)} onBlur={leave} />
      {why && (
        <span role="alert" className="mt-0.5 block text-xs text-error">
          {why}
        </span>
      )}
    </>
  );
}
