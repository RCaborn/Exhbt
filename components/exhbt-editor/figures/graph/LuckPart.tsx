"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { luckWords } from "@/components/graphs/luck-words";
import { pile } from "@/components/graphs/depths-press";
import { GraphBox } from "@/components/graphs/Graph";
import type { PlotData, Recipe } from "@/lib/graphs/recipe";
import { handOf } from "@/lib/graphs/luck";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { mayAsk, whyNotAsk } from "./edit";

/**
 * "Could it be luck?" in the graph's sheet (decision 0057). First the few things only the student can say, each a plain
 * statement, and one box for all of them. The pile a reader would see and what came of it stand under that, so the
 * question is met before the answer that would reward a yes. Until the box is ticked readers have no such button, and
 * the published page has nothing of it. It never holds up publishing.
 */
export default function LuckPart({ recipe, rows, theme, onSay }: { recipe: Recipe; rows: PlotData; theme: PortfolioTheme; onSay: (yes: boolean) => void }) {
  const luck = recipe.luck!, says = useMemo(() => luckWords({ recipe, data: rows }), [recipe, rows]), box = useRef<HTMLDivElement>(null), drawn = useRef(false), id = useId();
  const words = says && JSON.stringify(says), may = useMemo(() => !!mayAsk(recipe, rows), [recipe, rows]);
  useEffect(() => {
    const el = box.current, hand = handOf(luck, rows);
    if (!el || !words || !hand) return;
    el.replaceChildren();
    pile(el, JSON.parse(words), hand, 100, drawn.current || undefined);
    drawn.current = true;
    // The words change with whatever they are made of, and the rows are new after each edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, rows]);
  if (!says) return <p>{whyNotAsk(recipe, rows)}</p>;
  return (
    <>
      {may ? (
        <>
          <p>Readers can press &ldquo;Could it be luck?&rdquo; under this graph once you tick the box. It is only fair to ask if {says.sure.length > 2 ? "all of these are" : "both of these are"} true.</p>
          <ul id={`${id}all`} className="list-disc space-y-2 pl-5">
            {says.sure.map((t) => <li key={t}>{t}</li>)}
          </ul>
          <div className="xe-graph-picks">
            <label>
              <input type="checkbox" checked={luck.shown && luck.apart === true} aria-describedby={`${id}all ${id}then`} onChange={(e) => onSay(e.target.checked)} />
              <span>{says.sure.length > 2 ? "All of these are true" : "Both of these are true"}</span>
            </label>
          </div>
          <p id={`${id}then`} className="text-sm text-graphite">If one of them isn&rsquo;t true, or you aren&rsquo;t sure, leave the box empty. You can publish either way.</p>
        </>
      ) : (
        <p>{whyNotAsk(recipe, rows)}</p>
      )}
      <p className="font-semibold">{may ? "What readers will see" : "What luck did"}</p>
      <p>{says.ask}</p>
      <div className="xe-graph-look">
        <GraphBox theme={theme}>
          <div className="graph-asks">
            <div ref={box} className="graph-luck" />
          </div>
        </GraphBox>
      </div>
      <p className="font-semibold">{says.found}</p>
    </>
  );
}
