"use client";

import "../../css/graph.css";
import { useId, useRef, useState } from "react";
import { GraphStep } from "@/components/graphs/Graph";
import { lookAttrs, themeStyle } from "@/components/portfolio/themeFonts";
import { Button } from "@/components/ui/Button";
import { isProtected } from "@/lib/exhbt/charts";
import { isForm } from "@/lib/graphs/recipe";
import { useEnv, useUi } from "../../context";
import { labelOf } from "../../labels";
import { useDoc, useSection, useStore } from "../../store";
import type { GraphSection } from "./edit";
import type { Choice } from "./from-files";
import { wordsOf } from "./words";

/** What a file may be, as the engine reads them, each to its own limits on size and on what it unpacks to (lib/graphs/read.ts, READ_LIMITS). */
/** As many files as one graph is read from here. */
const MOST_FILES = 8;
const TYPES = ".csv,.tsv,.txt,.md,.xlsx,.xlsm,.xls,.ods,.docx,.pptx,.pdf,.ipynb,.json,.geojson,.sav,.zsav,.dta,.rds,.rdata,.rda,.mat";

/** Up to three names in full. A table with a column for every week would otherwise read out all of them. */
const few = (names: string[]) => (names.length > 3 ? `${names[0]}, ${names[1]} and ${names.length - 2} more` : names.join(" and "));

/**
 * A graph from another file, or from one sentence with its number in it. Both are read in the browser and never sent
 * anywhere: what goes to the server is the graph that is chosen. `question` is the one thing to ask where a project has
 * no graph; with none it is only the file, and `button` is what the way to it is called.
 */
export function NewGraph({ id, question, button = "Use another file" }: { id: string; question?: string; button?: string }) {
  const env = useEnv(), ui = useUi(), store = useStore(), s = useSection(id), label = useDoc((d) => labelOf(d, id)).toLowerCase();
  const [found, setFound] = useState<{ choices: Choice[]; ask: string | null } | null>(null), [busy, setBusy] = useState(false), [why, setWhy] = useState(""), [answer, setAnswer] = useState("");
  const pick = useRef<HTMLInputElement>(null), field = useId();
  const like = s?.kind === "graph" && s.recipe ? (s as GraphSection) : undefined;

  async function look(files: { name: string; bytes: Uint8Array }[]) {
    setBusy(true);
    setWhy("");
    try {
      const { graphsFrom } = await import("./from-files"), got = await graphsFrom(files, like);
      setFound({ choices: got.choices, ask: got.question });
      if (!got.choices.length) setWhy(files.some((f) => f.name === "Your answer.txt") ? "There's no graph in that yet. Say what you compared, with the number for each." : (got.why ?? "No graph could be made from that file."));
    } catch {
      setWhy("That couldn't be read. Try another file.");
    } finally {
      setBusy(false);
    }
  }
  async function take(c: Choice) {
    setBusy(true);
    setWhy("");
    try {
      const res = await fetch(`/api/exhbts/${env.id}/graph`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sectionId: id, recipe: c.recipe, rows: c.rows }) });
      const data = (await res.json().catch(() => ({}))) as { section?: GraphSection; error?: string };
      if (!res.ok || !data.section) return setWhy(data.error && res.status !== 404 ? data.error : "That graph couldn't be kept.");
      const next = data.section;
      store.patch(id, () => ({ ...next, id }), `use another file for ${label}`);
      setFound(null);
      ui.say("The new graph is in. Check it before you publish.");
    } catch {
      setWhy("Couldn't reach the server. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="xe-graph-new">
      {question && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (answer.trim()) void look([{ name: "Your answer.txt", bytes: new TextEncoder().encode(answer) }]);
          }}
        >
          <label htmlFor={field} className="label">
            {question}
          </label>
          <textarea id={field} className="field" rows={2} maxLength={600} value={answer} onChange={(e) => setAnswer(e.target.value)} />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="submit" size="sm" variant="ink" disabled={busy || !answer.trim()}>
              Draw it
            </Button>
            <Button size="sm" disabled={busy} onClick={() => pick.current?.click()}>
              Use a file
            </Button>
          </div>
        </form>
      )}
      {!question && (
        <div>
          <Button size="sm" disabled={busy} onClick={() => pick.current?.click()}>
            {button}
          </Button>
        </div>
      )}
      <input
        ref={pick}
        type="file"
        accept={TYPES}
        // Files with the same columns are read as one table, so several can be picked at once.
        multiple
        aria-label="A file with your numbers"
        className="sr-only"
        tabIndex={-1}
        onChange={async (e) => {
          const picked = [...(e.target.files ?? [])].slice(0, MOST_FILES);
          e.target.value = "";
          if (picked.length) await look(await Promise.all(picked.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }))));
        }}
      />
      <div aria-live="polite">
        {busy && <p>Reading it.</p>}
        {why && <p className="text-error">{why}</p>}
      </div>
      {!!found?.choices.length && (
        <ul className="xe-graph-others" aria-label="Graphs to choose from">
          {found.choices.map((c, i) => (
            <li key={c.id}>
              <span {...lookAttrs(env.theme)} style={themeStyle(env.theme)} className="xe-graph-small">
                <GraphStep recipe={{ ...c.recipe, misses: [`choice ${i}`] }} rows={c.rows} theme={env.theme} upTo="finding" small />
              </span>
              <Button size="sm" disabled={busy} label={`Use this graph: ${c.name || (isForm(c.recipe.form) ? few(c.recipe.y.map((y) => c.recipe.names[y] ?? y)) : wordsOf(c.recipe.title, c.recipe).text)}`} onClick={() => void take(c)}>
                {c.name || "Use this one"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Over today's chart fields, where a graph was looked for and there was none: the one question, a file, and what they give. */
export default function NoGraph({ id, question }: { id: string; question: string }) {
  const s = useSection(id);
  return s?.kind === "graph" && !isProtected(s.chart) ? (
    <div className="xe-graph mb-6 border-b border-line pb-6">
      <NewGraph id={id} question={question} />
    </div>
  ) : null;
}
