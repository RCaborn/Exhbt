"use client";

import { useLayoutEffect, useRef, useState } from "react";

type Mark = { x: number; y: number; w: number };
/** `in`: the graph says it somewhere. `at`: each place it can be seen now, so none for words behind a press. */
type Found = { in: boolean; at: Mark[] };
const bare = (s: string) => s.replace(/[\s\u00a0]+/g, " ").replace(/\u2212/g, "-").replace(/[\u2018\u2019]/g, "'").toLowerCase();

/** Where these words stand in the box: one line for each piece of them, however the graph has wrapped them. */
function find(box: HTMLElement, words: string): Found {
  const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), at: { node: Text; i: number }[] = [], o = box.getBoundingClientRect();
  let text = "";
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
    const el = n.parentElement;
    if (!el || el.closest("button, summary, style, .gx-sr, .gx-tip, .xe-graph-doubts")) continue;
    // One letter on the page for one here, with a space between two pieces.
    for (let i = 0; i < n.data.length; i++) {
      const c = bare(n.data[i]!)[0]!;
      if (c === " " && (!text || text.endsWith(" "))) continue;
      text += c;
      at.push({ node: n, i });
    }
    if (!text.endsWith(" ")) {
      text += " ";
      at.push({ node: n, i: Math.max(0, n.data.length - 1) });
    }
  }
  const want = bare(words).trim(), edge = (c?: string) => !c || !/[\p{L}\d]/u.test(c);
  const found: Found = { in: false, at: [] };
  for (let k = text.indexOf(want); want && k >= 0; k = text.indexOf(want, k + 1)) {
    if (!edge(text[k - 1]) || !edge(text[k + want.length])) continue;
    const r = document.createRange(), a = at[k]!, b = at[k + want.length - 1]!;
    r.setStart(a.node, a.i);
    r.setEnd(b.node, b.i + 1);
    found.in = true;
    // A browser may give words in a closed panel a place on the page, though nobody can see them.
    if (a.node.parentElement!.closest("details:not([open])")) continue;
    found.at.push(...[...r.getClientRects()].filter((q) => q.width > 1).map((q) => ({ x: q.left - o.left, y: q.bottom - o.top, w: q.width })));
  }
  return found;
}

/** "East: 15" is a row and its number, and "3.17 s" a number whose unit the axis may say, so those are looked for in parts. */
const ways = (w: string) => [w, w.includes(": ") ? w.split(": ")[0]! : (w.match(/^[^\d\s]?[\d.,]*\d(?= \p{L}+$)/u)?.[0] ?? w)];

/**
 * The words on the graph that couldn't be matched to the person's files: a line under each, and a sentence that names
 * them. The lines are drawn over the graph and never in it, so the drawing stays the one the page has. They are found again
 * whenever the graph is drawn again or changes size, so a word that has been typed over is no longer asked about.
 */
export function Doubts({ words }: { words: readonly string[] }) {
  const me = useRef<HTMLDivElement>(null), [found, setFound] = useState<{ w: string; at: Mark[] }[]>([]), key = words.join("\n");
  useLayoutEffect(() => {
    const own = me.current!, box = own.parentElement!;
    let ask = 0;
    const look = () => {
      const all = key ? key.split("\n") : [];
      // "June 7" and "June 7: 35" are one doubt.
      const next = all.filter((w, i) => !all.some((o, j) => j !== i && o.includes(w) && (o !== w || j < i))).flatMap((w) => {
        const there = ways(w).map((x) => find(box, x)).find((f) => f.in);
        return there ? [{ w, at: there.at }] : [];
      });
      setFound((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
    };
    const soon = () => {
      cancelAnimationFrame(ask);
      ask = requestAnimationFrame(look);
    };
    look();
    const drawn = new MutationObserver((all) => all.some((m) => !own.contains(m.target) && !(m.target as Element).closest?.(".gx-over, .gx-tip, [aria-live]")) && soon()), size = new ResizeObserver(soon);
    drawn.observe(box, { childList: true, characterData: true, subtree: true });
    size.observe(box);
    return () => {
      cancelAnimationFrame(ask);
      drawn.disconnect();
      size.disconnect();
    };
  }, [key]);
  return (
    <div ref={me} className="xe-graph-doubts">
      {found.flatMap((f) => f.at).map((m, i) => (
        <i key={i} aria-hidden style={{ left: m.x, top: m.y, width: m.w }} />
      ))}
      {found.length > 0 && <p>{`We couldn't match ${found.map((f) => `“${f.w}”`).join(" or ")} to your files.`}</p>}
    </div>
  );
}
