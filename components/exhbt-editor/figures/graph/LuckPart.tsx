"use client";

import { useEffect, useMemo, useRef } from "react";
import { luckWords } from "@/components/graphs/luck-words";
import { pile } from "@/components/graphs/depths-press";
import { GraphBox } from "@/components/graphs/Graph";
import type { PlotData, Recipe } from "@/lib/graphs/recipe";
import { handOf } from "@/lib/graphs/luck";
import { luckAgain } from "@/lib/graphs/luck-again";
import type { PortfolioTheme } from "@/lib/portfolio-themes";

/** Why readers aren't offered it, where the deals alone don't say so. */
const why = (recipe: Recipe, rows: PlotData): string => {
  const l = recipe.luck!, again = luckAgain({ recipe, data: rows }, { recipe: { ...recipe, luck: { ...l, shown: true } }, data: rows }), { told } = again;
  if (told?.includes("luck alone could do this")) return "Luck alone could do this, so readers aren\u2019t offered the question.";
  return told ?? "The graph no longer claims the gap that this is about, so readers aren\u2019t offered the question.";
};

/**
 * "Could it be luck?" in the graph's sheet (decision 0057): the pile a reader would see, what came of it, and the one thing
 * only the student can say, that every row stands by itself. Until they say it readers have no such button, and the
 * published page has nothing of it. It never holds up publishing.
 */
export default function LuckPart({ recipe, rows, theme, onSay }: { recipe: Recipe; rows: PlotData; theme: PortfolioTheme; onSay: (yes: boolean) => void }) {
  const luck = recipe.luck!, says = useMemo(() => luckWords({ recipe, data: rows }), [recipe, rows]), box = useRef<HTMLDivElement>(null), drawn = useRef(false);
  const words = says && JSON.stringify(says);
  useEffect(() => {
    const el = box.current, hand = handOf(luck, rows);
    if (!el || !words || !hand) return;
    el.replaceChildren();
    pile(el, JSON.parse(words), hand, 100, drawn.current || undefined);
    drawn.current = true;
    // The words change with whatever they are made of, and the rows are new after each edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, rows]);
  if (!says) return <p>{why(recipe, rows)}</p>;
  return (
    <>
      <p>{says.ask}</p>
      <div className="xe-graph-look">
        <GraphBox theme={theme}>
          <div className="graph-asks">
            <div ref={box} className="graph-luck" />
          </div>
        </GraphBox>
      </div>
      <p className="font-semibold">{says.found}</p>
      {luck.shown ? (
        <>
          <p>{says.check.replace("Switch it off if", "Leave the box empty if")}</p>
          <div className="xe-graph-picks">
            <label>
              <input type="checkbox" checked={luck.apart === true} onChange={(e) => onSay(e.target.checked)} />
              <span>None of those is true here</span>
            </label>
          </div>
          <p className="text-sm text-graphite">Readers can then press “Could it be luck?” under this graph.</p>
        </>
      ) : (
        <p>{why(recipe, rows)}</p>
      )}
    </>
  );
}
