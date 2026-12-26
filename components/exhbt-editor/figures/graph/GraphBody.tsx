"use client";

import "../../css/graph.css";
import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { graphRows } from "@/app/(app)/exhbts/[id]/graph-actions";
import { Graph, GraphStep } from "@/components/graphs/Graph";
import { useForms } from "@/components/graphs/form-code";
import { lookAttrs, themeStyle } from "@/components/portfolio/themeFonts";
import { Button } from "@/components/ui/Button";
import { chartIssues, protectModes, type Protect } from "@/lib/exhbt/charts";
import { protectGraphs } from "@/lib/graph-check";
import { byHand } from "@/lib/graph-as-read";
import { asItReads, isSaid, rightMark, rowsFileOf, sayRight, swapPair, toldNow } from "@/lib/graph-recipe";
import { heldBack, impossible } from "@/lib/graph-values";
import { isForm, type PlotData, type Recipe } from "@/lib/graphs/recipe";
import { useEnv, useRuntime } from "../../context";
import { again } from "../../again";
import { labelOf } from "../../labels";
import { useDoc, useSection, useStore } from "../../store";
import { Doubts } from "./Doubts";
import { axesOf, canEditRows, cellIn, copiedRow, fromSeveral, letAsk, lookName, namedFirst, otherGraphs, pickable, pickedNow, pickOut, placeOf, remade, renamed, retitled, rowMore, rowOut, rowsOf, standsOn, type GraphSection, type Made, type Stand } from "./edit";
import { NewGraph } from "./NewGraph";
import { RowsGrid } from "./RowsGrid";
import { TiedField } from "./TiedField";
import { useTyped } from "./typed";

/*
 * The sheet of a graph drawn from the person's own rows (decision 0046). It opens on the three things a person does
 * first: read the graph, see each number it stands on beside the place it was copied from, and say it is right. What
 * can be changed is under that, shut until it is wanted. Every change goes through the check the server makes
 * (edit.ts), so nothing here can lose the graph as the project is saved, and each is one step of Undo.
 */

/** Numbers listed before "Show all": the ones the words say come first. */
const LISTED = 5;

/** "Could it be luck?", fetched when that part is opened. */
const LuckPart = lazy(() => again(() => import("./LuckPart")).catch(() => ({ default: () => <p>This couldn&apos;t be fetched. Close the sheet and open it again.</p> })));

/** The rows of a graph: the ones in the project, or the ones in its file once they have come. */
function useRows(recipe: Recipe | undefined): { rows?: PlotData; state: "ready" | "coming" | "gone" } {
  const { id } = useEnv(), file = rowsFileOf(recipe);
  const [got, setGot] = useState<{ file: string; rows: PlotData | null } | null>(null);
  useEffect(() => {
    if (!file) return;
    let off = false;
    graphRows(id, file)
      .catch(() => null)
      .then((rows) => void (off || setGot({ file, rows })));
    return () => void (off = true);
  }, [id, file]);
  if (!file) return { rows: rowsOf(recipe), state: "ready" };
  if (got?.file !== file) return { state: "coming" };
  return got.rows ? { rows: got.rows, state: "ready" } : { state: "gone" };
}

/** The recipe as the sheet draws it: the same graph is on the page behind, and two drawings can't share their ids. */
const apart = (r: Recipe): Recipe => ({ ...r, misses: ["in the sheet"] });

/** The sheet, once the code that draws and checks this form of graph is here. */
export default function GraphBody({ id }: { id: string }): ReactNode {
  const s = useSection(id), g = s?.kind === "graph" ? s : undefined, code = useForms(g?.recipe?.form, g?.other?.form);
  if (code !== "ready") return <p role="status">{code === "coming" ? "Opening the graph." : "The graph couldn't be opened. Close this and try again."}</p>;
  return <Body id={id} />;
}

function Body({ id }: { id: string }): ReactNode {
  const store = useStore(), env = useEnv(), { uiApi } = useRuntime();
  const s = useSection(id), label = useDoc((d) => labelOf(d, id)).toLowerCase(), undo = useDoc(() => store.undoLabel());
  const section = s?.kind === "graph" && s.recipe ? s : null;
  const { rows, state } = useRows(section?.recipe), other = useRows(section?.other);
  // What was said last, and the graph it was said of. It goes with that graph, whoever changes it: a cell, another file, or an undo.
  const [last, setLast] = useState({ why: "", told: "", of: "" });
  // The button goes once it is pressed, so the focus goes to what it says instead.
  const all = useRef<HTMLDivElement>(null), done = useRef<HTMLParagraphElement>(null), says = useRef<HTMLDivElement>(null), toDone = useRef(false), waiting = !!section && !isSaid(section);
  useEffect(() => {
    if (toDone.current && !waiting) done.current?.focus({ preventScroll: true });
    toDone.current = false;
  }, [waiting]);
  if (!section) return null;
  const recipe = section.recipe!, now = rightMark(recipe), { why, told } = last.of === now ? last : { why: "", told: "" };
  const setWhy = (t: string) => setLast((q) => ({ why: t, told: q.of === now ? q.told : "", of: now }));

  /** Makes a change to the section as it is now. Answers why not, or "". */
  const change = (make: (now: GraphSection) => Made, name?: string): string => {
    const now = store.get().sections.find((x) => x.id === id);
    if (now?.kind !== "graph" || !now.recipe) return "This graph is no longer on the page.";
    const m = make(now);
    if (!m.ok) return m.why;
    store.patch(id, () => m.section, name);
    setLast({ why: "", told: m.told ?? "", of: rightMark(m.section.recipe ?? now.recipe) });
    return "";
  };
  const words = (put: (r: Recipe) => Recipe, name?: string) => change((now) => remade(now, put(now.recipe!), rows), name);
  const press = (make: (now: GraphSection) => Made, name: string) => { const no = change(make, name); if (no) setWhy(no); };

  // A value that can't be, or the sums on the picture that its own rows don't bear out, for as long as that is so.
  const cant = rows ? impossible(recipe, rows) : "", open = rows ? heldBack(recipe, rows) : "";
  /** Why it can't be said to be right yet, brought into view: the button is at the foot of a long sheet and the reason stands above the rows. */
  const notYet = (why: string) => {
    setWhy(why);
    requestAnimationFrame(() => says.current?.scrollIntoView({ block: "center" }));
  };
  if (state !== "ready") return <p role="status">{state === "coming" ? "Fetching the graph's rows." : "The graph's rows couldn't be fetched. Close this and try again."}</p>;
  return (
    <div ref={all} className="xe-graph" data-graph-of={id}>
      <div {...lookAttrs(env.theme)} style={themeStyle(env.theme)} className="xe-graph-look">
        <Graph recipe={apart(recipe)} rows={rows} theme={env.theme} />
        {waiting && <Doubts words={section.ask?.marked ?? []} />}
      </div>
      {section.other && other.state === "ready" && <Pair section={section} rows={rows} otherRows={other.rows} onSwap={() => press((now) => { const next = swapPair(now); return remade(next, next.recipe!, other.rows); }, `switch ${label}`)} />}
      <RightOrNot
        key={id}
        section={section}
        rows={rows}
        waiting={waiting}
        list={standsOn(recipe, rows, section.ask?.quotes)}
      />
      <div ref={says} aria-live="polite">
        {why && <p className="text-error">{why}</p>}
        {told && <p data-told>{told}</p>}
        {open && <p data-unsettled>{open}</p>}
      </div>
      <div className="xe-graph-parts">
        <Part name="Words">
          <TiedField key={`${id} title`} label="Title" stored={recipe.title} recipe={recipe} max={160} send={(t, first) => change((now) => retitled(now, { ...now.recipe!, title: t }, rows), first ? `edit ${label}'s title` : undefined)} />
          <TiedField key={`${id} note`} label="Note" stored={recipe.note ?? ""} recipe={recipe} max={120} send={(t, first) => words((r) => blank(r, "note", t), first ? `edit ${label}'s note` : undefined)} />
          <TiedField key={`${id} tested`} label="How it was tested" stored={recipe.tested ?? ""} recipe={recipe} max={200} send={(t, first) => words((r) => blank(r, "tested", t), first ? `edit how ${label} was tested` : undefined)} />
          {/* Under the title on the page: "p = 0.31: a gap this size could be chance". */}
          <TiedField key={`${id} chance`} label="Whether it could be chance" stored={recipe.chance ?? ""} recipe={recipe} max={160} send={(t, first) => words((r) => blank(r, "chance", t), first ? `edit whether ${label} could be chance` : undefined)} />
          {axesOf(recipe).map((a) => (
            <Name key={a.col} label={a.label} name={a.name} send={(t, first) => words((r) => renamed(r, a.col, t), first ? `rename ${label}'s axis` : undefined)} />
          ))}
        </Part>
        {recipe.luck && rows && (
          <Part name="Could it be luck?">
            <Suspense fallback={<div className="min-h-96" />}>
              <LuckPart recipe={recipe} rows={rows} theme={env.theme} onSay={(yes) => press((now) => letAsk(now, yes, rows), yes ? `let readers ask about luck under ${label}` : `stop readers asking about luck under ${label}`)} />
            </Suspense>
          </Part>
        )}
        {pickable(recipe, rows).length > 0 && (
          <Part name="Pick something out">
            <PickOut names={pickable(recipe, rows)} picked={pickedNow(recipe, rows)} onPick={(names) => press((now) => remade(now, pickOut(now.recipe!, names), rows), `pick out on ${label}`)} />
          </Part>
        )}
        <Others id={id} section={section} rows={rows} onPick={(r) => press((now) => remade(now, { ...r, title: now.recipe!.title }, rows), `change ${label}`)} />
        <Part name="Numbers">
          {canEditRows(recipe) ? (
            <RowsGrid
              recipe={recipe}
              rows={rows!}
              setCell={(col, i, t, first) => change((now) => cellIn(now, col, i, t), first ? `edit ${label}'s numbers` : undefined)}
              removeRow={(i) => press((now) => rowOut(now, i), `remove a row from ${label}`)}
              addRow={() => press((now) => rowMore(now), `add a row to ${label}`)}
            />
          ) : (
            <p>{rows ? `These ${rows.rows.toLocaleString("en-GB")} rows are too many to edit here. Change them in ${recipe.from.file || "your file"}.` : "These numbers are from your write-up. Change them there."}</p>
          )}
          <NewGraph id={id} />
        </Part>
        <Hide section={section} onHide={(p) => press((now) => ({ ok: true, section: hidden(now, p) }), `protect ${label}'s numbers`)} />
      </div>
      <div className="xe-graph-end">
        {!waiting && section.said && (
          <p ref={done} tabIndex={-1} className="xe-graph-done">
            <Check aria-hidden size={16} strokeWidth={2.5} /> You said this is right.
          </p>
        )}
        {undo?.includes(label) && (
          <Button size="sm" label={`Undo: ${undo}`} onClick={() => uiApi.say(store.undo().words)}>
            Undo
          </Button>
        )}
        <Button variant={waiting ? undefined : "ink"} size="sm" onClick={() => uiApi.close()}>
          Done
        </Button>
        {waiting && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              // What was refused still stands in its box, so a yes now would be to a number that isn't on the graph. The box has the reason beside it.
              const no = all.current?.querySelector<HTMLElement>("[aria-invalid=true]");
              if (no) {
                no.closest("details")?.setAttribute("open", "");
                no.focus({ preventScroll: true });
                return no.scrollIntoView({ block: "center" });
              }
              const copy = rows ? copiedRow(rows) : -1;
              if (copy >= 0) return notYet(`Row ${copy + 1} is still a copy of the row above it. Under Numbers, type its own numbers or remove it. Then you can say the graph is right.`);
              if (cant) return notYet(`This graph can't be right yet. ${canEditRows(recipe) ? "Put the number right under Numbers" : "Put the number right in your file and use the file again"}. Then you can say the graph is right.`);
              if (open) return notYet("The numbers in this graph don't agree with each other yet. Put them right under Numbers. Then you can say the graph is right.");
              setWhy("");
              toDone.current = true;
              store.patch(id, (x) => (x.kind === "graph" ? sayRight(x) : x), `say ${label} is right`);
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

const blank = (r: Recipe, key: "note" | "tested" | "chance", t: string): Recipe => {
  const { [key]: _was, ...rest } = r;
  void _was;
  return t ? { ...rest, [key]: t } : key === "note" ? { ...rest, noteOn: undefined } : rest;
};

/** One thing that can be changed, shut until it is wanted. */
function Part({ name, children }: { name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{name}</summary>
      {open && <div className="xe-graph-part">{children}</div>}
    </details>
  );
}

/* ---------------- The three things first ---------------- */

function RightOrNot({ section, rows, waiting, list }: { section: GraphSection; rows?: PlotData; waiting: boolean; list: Stand[] }) {
  const [all, setAll] = useState(false);
  const r = section.recipe!, ask = section.ask, place = r.from.file.trim() ? placeOf(r.from) : "your write-up", typed = !!rows && byHand(r, rows);
  // What the words say, and what couldn't be found, are never behind a button.
  const first = list.filter((q, i) => q.said || q.lost || i < LISTED), shown = all || list.length - first.length < 3 ? list : first;
  const questions = waiting ? [...new Set([ask?.first, ...(ask?.questions ?? [])].filter((q): q is string => !!q))] : [];
  // What the making of it changed or left out, for them alone, for as long as they haven't said it's right or changed a row by hand. A line about a number of the title goes with that number.
  const told = toldNow(ask, waiting, typed, asItReads(r.title, r));
  return (
    <section aria-label="Where its numbers came from">
      {told.map((t) => (
        <p key={t} data-graph-told>
          {t}
        </p>
      ))}
      {questions.map((q) => (
        <p key={q} className="xe-graph-ask">
          {q}
        </p>
      ))}
      <h3>{list.length ? "Where its numbers came from" : typed ? `The readings are from ${place}` : `Every reading is from ${place}`}</h3>
      {typed && <p data-by-hand>Some of the rows were changed by hand since.</p>}
      {shown.length > 0 && (
        <ul className="xe-graph-list">
          {shown.map((q) => (
            <li key={q.id} data-lost={q.lost && waiting ? "" : undefined}>
              <b>{q.text}</b>
              <span>
                {q.what && <span className="xe-graph-what">{q.what}</span>}
                {q.from && <span className="xe-graph-from">{q.quoted ? <q>{q.from}</q> : q.lost && !waiting ? "You said this is right." : q.from}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {shown.length < list.length && (
        <Button size="sm" onClick={() => setAll(true)}>
          {`Show all ${list.length}`}
        </Button>
      )}
    </section>
  );
}

/* ---------------- What can be changed ---------------- */

/** Every reading, or only the numbers they wrote, where the project has both. */
function Pair({ section, rows, otherRows, onSwap }: { section: GraphSection; rows?: PlotData; otherRows?: PlotData; onSwap: () => void }) {
  const name = useId(), now = section.recipe!, other = section.other!, every = (rows?.rows ?? 0) >= (otherRows?.rows ?? 0) && !now.small;
  // Where either is a newer form, both go by what they show: "The range each could be", "A dot for each". Each name keeps its place whichever is on show.
  const own = [now, other].some((r) => !isForm(r.form)), first = own ? namedFirst(now, other) : every;
  const names = own ? (first ? [lookName(now), lookName(other)] : [lookName(other), lookName(now)]) : ["Every reading", "The numbers you wrote"];
  return (
    <fieldset className="xe-graph-pair">
      <legend className="sr-only">What it shows</legend>
      {[true, false].map((v) => (
        <label key={String(v)}>
          <input type="radio" name={name} checked={v === first} onChange={onSwap} />
          <span>{names[v ? 0 : 1]}</span>
        </label>
      ))}
    </fieldset>
  );
}

function PickOut({ names, picked, onPick }: { names: string[]; picked: string[]; onPick: (names: string[]) => void }) {
  const on = (n: string) => picked.some((p) => p.toLowerCase() === n.toLowerCase());
  return (
    <fieldset className="xe-graph-picks">
      <legend>One or two, drawn darker</legend>
      {names.map((n) => (
        <label key={n}>
          <input type="checkbox" checked={on(n)} disabled={!on(n) && picked.length >= 2} onChange={(e) => onPick(e.target.checked ? [...picked, n] : picked.filter((p) => p.toLowerCase() !== n.toLowerCase()))} />
          <span>{n}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** The other ways the same columns can be drawn, each a small picture of these very rows. A newer kind keeps only its own columns, so there the way to another graph is the file. */
function Others({ id, section, rows, onPick }: { id: string; section: GraphSection; rows?: PlotData; onPick: (r: Recipe) => void }) {
  const { theme } = useEnv(), name = useId();
  const others = useMemo(() => otherGraphs(section, rows), [section, rows]), recipe = section.recipe!;
  if (!others.length) {
    const file = recipe.from.file.trim(), several = fromSeveral(recipe.from);
    return (
      <Part name="Another graph">
        <p>{several ? `The rows here are only the ones this graph needs. They were read from ${file} as one table, so to see the others they can give, pick the same files again, all at once.` : file ? `The rows here are only the ones this graph needs, so to see the others that ${file} can give, use the same file again.` : "The rows here are only the ones this graph needs, so to see others, use a file with your numbers in it."}</p>
        <NewGraph id={id} button={several ? "Use the same files" : file ? "Use the same file" : "Use a file"} />
      </Part>
    );
  }
  return (
    <Part name="Another graph">
      <fieldset className="xe-graph-others">
        <legend className="sr-only">Which graph</legend>
        {[{ id: "now", name: lookName(recipe), recipe }, ...others].map((o) => (
          <label key={o.id}>
            <input type="radio" name={name} checked={o.id === "now"} onChange={() => onPick(o.recipe)} />
            <span {...lookAttrs(theme)} style={themeStyle(theme)} className="xe-graph-small">
              <GraphStep recipe={apart(o.recipe)} rows={rows} theme={theme} upTo="finding" small />
            </span>
            <span>{o.name}</span>
          </label>
        ))}
      </fieldset>
    </Part>
  );
}

function Name({ label, name, send }: { label: string; name: string; send: (t: string, first: boolean) => string }) {
  const id = useId(), { value, why, type, leave } = useTyped(name, (a, b) => a === b, send);
  return (
    <div className="xe-graph-field">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input id={id} className="field" value={value} maxLength={40} aria-invalid={why ? true : undefined} aria-describedby={why ? `${id}-why` : undefined} onChange={(e) => type(e.target.value)} onBlur={leave} />
      {why && (
        <p id={`${id}-why`} role="alert" className="text-sm text-error">
          {why}
        </p>
      )}
    </div>
  );
}

/** The section with its numbers protected: a plain graph of changes or an index, and none of its rows. */
const hidden = (s: GraphSection, protect: Protect): GraphSection => protectGraphs({ sections: [{ ...s, chart: { ...s.chart, protect } }] } as Parameters<typeof protectGraphs>[0]).sections[0] as GraphSection;

function Hide({ section, onHide }: { section: GraphSection; onHide: (p: Protect) => void }) {
  const ways = protectModes(section.chart.kind).filter((p) => !chartIssues({ ...section.chart, protect: p } as typeof section.chart, "chart").some((i) => i.path.endsWith(".protect")));
  return (
    <Part name="Protect the real numbers">
      {ways.length ? (
        <>
          <p>Your page then has a plain graph of how far each value moved, and none of its rows.</p>
          <div className="flex flex-wrap gap-2">
            {ways.includes("change") && <Button size="sm" onClick={() => onHide("change")}>Show changes in %</Button>}
            {ways.includes("index") && <Button size="sm" onClick={() => onHide("index")}>Show an index from 100</Button>}
          </div>
        </>
      ) : (
        <p>This graph can&apos;t hide its numbers. Another graph of them might.</p>
      )}
    </Part>
  );
}
