"use client";

import "../css/figures.css";
import { lazy, Suspense, useLayoutEffect, useRef, type ReactNode } from "react";
import { ChartEditor } from "@/components/editor/ChartEditor";
import { Button } from "@/components/ui/Button";
import type { Chart } from "@/lib/exhbt/charts";
import { useGraphNews } from "@/lib/graph-making";
import { isSaid, retyped, sayRight } from "@/lib/graph-recipe";
import { useIssues, useRuntime, useUiState } from "../context";
import { labelOf } from "../labels";
import { useDoc, useSection, useStore } from "../store";
import { Sheet } from "../ui/Sheet";
import { FOUND_QUESTION } from "./graph/words";

/** The sheet of a graph drawn from the person's own rows (decision 0046), with what draws and checks one: fetched only for a project that has one. */
const GraphBody = lazy(() => import("./graph/GraphBody"));
/** The one question, where a graph was looked for in the person's files and there was none. */
const NoGraph = lazy(() => import("./graph/NewGraph"));

/*
 * A graph's figures (decision 0026, "What the page does not draw"): the existing ChartEditor, `bare`,
 * in a sheet at the side, the group named "Graph N" with its kind radios as in the classic editor.
 * Each change goes straight to the store with no undo entry, so the graph on the page redraws behind
 * the sheet as the person types. A graph just added opens here (F's board.add); so do "Edit figures"
 * and a press on the graph (GraphExtras), and "Things to fix" for any issue under `sections.N.chart`.
 *
 * ChartEditor's fields carry ids and names, not issue paths, so once it has drawn, each field and row
 * is given the `data-path` of the issues about it (`sections.N.chart.title`, `….rows.2.label`,
 * `….rows.2`, `….rows`): G's jump finds the exact field in the open sheet, or the row or grid an
 * issue with no field of its own is about.
 *
 * A graph drawn from the person's own rows has another body (graph/GraphBody.tsx): its plain chart is only what older
 * pages draw, and a change to that by hand would lose the rows.
 */
export function ChartSheet(): ReactNode {
  // Named for the graph it is open on: "Edit figures: Graph 1", "Edit figures: Key figure".
  const id = useUiState((s) => (s.sheet?.name === "chart" ? (s.sheet.sectionId ?? "") : ""));
  const label = useDoc((d) => (id && d.sections.some((x) => x.id === id) ? labelOf(d, id) : ""));
  const own = useDoc((d) => {
    const s = d.sections.find((x) => x.id === id);
    return s?.kind === "graph" && !!s.recipe;
  });
  // A plain chart left of a graph nobody had said is right is asked about too.
  const waiting = useDoc((d) => d.sections.some((x) => x.id === id && x.kind === "graph" && !isSaid(x)));
  // The id is gone from the view by the time the sheet has shut, so it is kept for the focus to go back to the graph's chip.
  const last = useRef("");
  if (id) last.current = id;
  const chip = () => {
    const frame = Array.from(document.querySelectorAll<HTMLElement>("[data-section-id]")).find((f) => f.dataset.sectionId === last.current);
    return frame?.querySelector<HTMLElement>(".xe-fig-chip") ?? null;
  };
  return (
    <Sheet name="chart" title={own || waiting ? `${waiting ? "Check" : "Edit"} ${label.toLowerCase()}` : label ? `Edit figures: ${label}` : "Edit figures"} returnTo={chip}>
      {own ? (
        <Suspense fallback={<p role="status">Opening the graph.</p>}>
          <GraphBody key={id} id={id} />
        </Suspense>
      ) : (
        <ChartBody />
      )}
    </Sheet>
  );
}

function ChartBody() {
  const id = useUiState((s) => (s.sheet?.name === "chart" ? (s.sheet.sectionId ?? "") : ""));
  const store = useStore();
  const { uiApi, env } = useRuntime();
  const issues = useIssues();
  const s = useSection(id);
  // What the last look for a graph asked, in this tab or when the project was drafted (lib/graph-making.ts).
  const news = useGraphNews(env.id);
  const question = (news?.state === "none" ? news.question || FOUND_QUESTION : null) || env.draftTools?.aiVersion?.graphQuestion;
  const index = useDoc((d) => d.sections.findIndex((x) => x.id === id));
  const n = useDoc((d) => d.sections.filter((x) => x.kind === "graph").findIndex((x) => x.id === id));
  const root = useRef<HTMLDivElement>(null);
  const chart = s?.kind === "graph" ? s.chart : null, waiting = s?.kind === "graph" && !isSaid(s);
  const base = `sections.${index}.chart`;
  const at = Math.max(0, n);

  // After every draw: the issue paths on ChartEditor's fields (a row added or the kind changed draws new ones).
  useLayoutEffect(() => {
    if (root.current && chart) tagPaths(root.current, chart, base, at);
  });

  if (!chart) return <p className="text-graphite">This graph is no longer on the page.</p>;
  return (
    <div ref={root} className="xe-fig-chart" data-chart-of={id}>
      {question && (
        <Suspense fallback={null}>
          <NoGraph id={id} question={question} />
        </Suspense>
      )}
      <ChartEditor chart={chart} index={at} base={base} bare onChange={(c) => store.patch(id, (x) => (x.kind === "graph" ? retyped(x, c) : x))} issues={issues.shown} />
      <div data-sheet-end className="mt-6 flex justify-end gap-2">
        <Button variant="ink" size="sm" onClick={() => uiApi.close()}>
          Done
        </Button>
        {waiting && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              // This button goes, so Done has the focus.
              root.current?.querySelector<HTMLElement>("[data-sheet-end] button")?.focus();
              store.patch(id, (x) => (x.kind === "graph" ? sayRight(x) : x), `say ${labelOf(store.get(), id).toLowerCase()} is right`);
              uiApi.say("You've said this graph is right.");
            }}
          >
            Looks right
          </Button>
        )}
      </div>
    </div>
  );
}

/** Gives ChartEditor's fields the issue paths chartIssues (lib/exhbt/charts.ts) reports, by their ids and their place in its grid. */
function tagPaths(root: HTMLElement, c: Chart, base: string, index: number) {
  const tag = (el: Element | null | undefined, path: string) => {
    const want = path ? `${base}.${path}` : base;
    if (el && el.getAttribute("data-path") !== want) el.setAttribute("data-path", want);
  };
  tag(root.querySelector("fieldset"), "");
  for (const key of ["title", "xTitle", "yTitle", "unit", "xUnit", "beforeLabel", "afterLabel", "protect", "highlight"]) tag(root.querySelector(`#chart-${index}-${key}`), key);

  // The figures: a table of rows (most kinds), of points (scatter), of cells (table), or a list of numbers.
  if (c.kind === "numbers") {
    const list = root.querySelector("fieldset ol");
    tag(list, "tiles");
    list?.querySelectorAll(":scope > li").forEach((li, j) => {
      tag(li, `tiles.${j}`);
      tag(li.querySelector("input"), `tiles.${j}.label`);
    });
    return;
  }
  const table = root.querySelector("fieldset table");
  if (!table) return;
  const rows = c.kind === "scatter" ? "points" : "rows";
  tag(table, rows);
  table.querySelectorAll(":scope > tbody > tr").forEach((tr, j) => {
    tag(tr, `${rows}.${j}`);
    if (c.kind === "table") tr.querySelectorAll("input").forEach((cell, k) => tag(cell, `rows.${j}.${k}`));
    else tag(tr.querySelector("input"), `${rows}.${j}.label`);
  });
  // Series names (grouped, stacked, line) and a table's headings sit in the head row.
  const head = table.querySelector(":scope > thead > tr");
  const names = head ? [...head.querySelectorAll("input")] : [];
  if (c.kind === "table") {
    tag(head, "columns");
    names.forEach((el, k) => tag(el, `columns.${k}`));
  } else if (names.length) {
    tag(head, "series");
    names.forEach((el, k) => tag(el, `series.${k}`));
  }
}
