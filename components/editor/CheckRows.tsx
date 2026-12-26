"use client";

import "./check-rows.css";
import { useMemo, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import type { ExhbtDoc } from "@/lib/exhbt/blocks";
import { answerCheck, checkRows, numbersAsWritten, tickNumbers, type CheckRow, type NumberSource } from "@/lib/exhbt/numbers";
import { normaliseNumber, numberSpans } from "@/lib/exhbt/verify";

/**
 * What is left to check on an AI draft, in the three places that list it: the top bar's panel, the publish sheet and
 * the classic editor (decision 0048). The rows and their order are checkRows' (lib/exhbt/numbers.ts): the numbers we
 * couldn't find, one each; the found ones by part of the page, with the lines of the person's files that hold them; then
 * "read" and "we". Each press answers one row and is one entry for Undo. Nothing answers them all at once.
 *
 * A press takes its row away, so the focus goes to the next one. After the last, `onLast` says where it goes.
 */
export function CheckRows({
  doc,
  sources,
  change,
  say,
  showMe,
  onLast,
  buttonClass = "",
}: {
  doc: ExhbtDoc;
  /** Where the found numbers came from (AiVersion.numbers); null when that isn't known. */
  sources: NumberSource[] | null;
  /** Changes the doc; `label` is what Undo calls it. */
  change: (fn: (doc: ExhbtDoc) => ExhbtDoc, label: string) => void;
  say?: (words: string) => void;
  /** Goes to a number on the page. Left out where there is no way to. */
  showMe?: (path: string) => void;
  onLast?: (root: HTMLElement | null) => void;
  buttonClass?: string;
}): ReactNode {
  const root = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => checkRows(doc, sources), [doc, sources]);
  // A draft with `checks` has each number as the project writes it. Any other has today's list, to the letter.
  const written = useMemo(() => (doc.checks ? numbersAsWritten(doc) : (n: string) => n), [doc]);
  if (!rows.length) return null;
  const right = doc.checks ? "That’s right" : "That's right";

  const answer = (row: CheckRow, fn: (doc: ExhbtDoc) => ExhbtDoc, label: string, said: string) => {
    const at = rows.indexOf(row);
    const box = root.current;
    change(fn, label);
    say?.(said);
    if (rows.length === 1) return onLast?.(box);
    requestAnimationFrame(() => {
      const ticks = box?.querySelectorAll<HTMLElement>("[data-check-row] .check-actions button:first-child") ?? [];
      ticks[Math.min(at, ticks.length - 1)]?.focus();
    });
  };

  const numberRow = (row: CheckRow) => {
    const each = row.shown ?? row.numbers.map(written);
    const shown = each.join(" · ");
    const path = row.path;
    return (
      <li key={`${row.kind}|${row.numbers.join("|")}`} data-check-row={row.kind} className={row.kind === "found" ? "check-row check-row-found" : "check-row"}>
        <span className="check-words">
          {row.kind === "found" ? (
            <strong className="font-mono">{shown}</strong>
          ) : (
            <>
              Check this number: <strong className="font-mono">{shown}</strong>
            </>
          )}
          {row.kind === "missing" && <span className="check-more">We couldn{doc.checks ? "’" : "'"}t find it in your files. Fix it in the text, or confirm it.</span>}
          {row.drawn && <span className="check-more">On your graph, which we drew from your files.</span>}
          {row.quotes.map((q) => (
            <q key={q} className="check-more">
              <Quote text={q} numbers={row.numbers} />
            </q>
          ))}
        </span>
        <span className="check-actions">
          <Button
            size="sm"
            className={buttonClass}
            label={`${right}: ${each.join(", ")}`}
            onClick={() => answer(row, (d) => tickNumbers(d, row.numbers), `confirm ${row.numbers.length > 3 ? `${row.numbers.length} numbers` : each.join(", ")}`, `Confirmed ${each.join(", ")}.`)}
          >
            {right}
          </Button>
          {showMe && path && (
            <Button size="sm" className={buttonClass} label={`Show me: ${each.join(", ")}`} onClick={() => showMe(path)}>
              Show me
            </Button>
          )}
        </span>
      </li>
    );
  };

  const lookFor = rows.filter((r) => r.kind === "missing" || r.kind === "unknown");
  const found = rows.filter((r) => r.kind === "found");
  return (
    <div ref={root} className="check-rows">
      {lookFor.length > 0 && (
        <ul aria-label="Numbers to check" className="check-list">
          {lookFor.map(numberRow)}
        </ul>
      )}
      {found.length > 0 && (
        <>
          <p>Found in your files. Check each one.</p>
          <ul aria-label="Found in your files" className="check-list">
            {found.map(numberRow)}
          </ul>
        </>
      )}
      {rows.map((row) =>
        row.kind === "read" || row.kind === "we" ? (
          <div key={row.kind} data-check-row={row.kind} className="check-row check-row-found">
            <span className="check-words">{row.kind === "read" ? "Read it through." : "You marked some steps as yours. Check the words say “we” for the rest."}</span>
            <span className="check-actions">
              {row.kind === "read" ? (
                <Button size="sm" className={buttonClass} onClick={() => answer(row, (d) => answerCheck(d, "read"), "read it through", "Marked as read.")}>
                  I’ve read it
                </Button>
              ) : (
                <Button size="sm" className={buttonClass} onClick={() => answer(row, (d) => answerCheck(d, "we"), "check the words", "Done.")}>
                  Done
                </Button>
              )}
            </span>
          </div>
        ) : null,
      )}
    </div>
  );
}

/** A line of the person's files with this row's numbers in bold, found by value. */
function Quote({ text, numbers }: { text: string; numbers: string[] }) {
  const wanted = new Set(numbers.map(normaliseNumber));
  const parts: ReactNode[] = [];
  let from = 0;
  for (const { at, raw } of numberSpans(text)) {
    if (!wanted.has(normaliseNumber(raw))) continue;
    parts.push(text.slice(from, at), <strong key={at}>{raw}</strong>);
    from = at + raw.length;
  }
  return (
    <>
      {parts}
      {text.slice(from)}
    </>
  );
}

/** Puts the focus on a heading, or anything else that can't take it by itself. */
export function focusOn(el: HTMLElement | null | undefined): void {
  if (!el) return;
  if (!el.hasAttribute("tabindex")) el.tabIndex = -1;
  el.focus({ preventScroll: true });
}
