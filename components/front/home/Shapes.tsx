"use client";

import { useEffect } from "react";

/** A mark in a stretched box: its middle, its size, and how many of the box's own units a pixel is each way. */
type Shape = (x: number, y: number, s: number, u: number, v: number) => string;
const SHAPES: Record<string, Shape> = {
  ring: (x, y, s, u, v) => `M${r(x - s * u)} ${y}a${r(s * u)} ${r(s * v)} 0 1 0 ${r(2 * s * u)} 0a${r(s * u)} ${r(s * v)} 0 1 0 ${r(-2 * s * u)} 0`,
  cross: (x, y, s, u, v) => `M${r(x - s * u)} ${y}h${r(2 * s * u)}M${x} ${r(y - s * v)}v${r(2 * s * v)}`,
  stroke: (x, y, s, _, v) => `M${x} ${r(y - s * v)}v${r(2 * s * v)}`,
  slash: (x, y, s, u, v) => `M${r(x - s * 0.7 * u)} ${r(y + s * v)}l${r(1.4 * s * u)} ${r(-2 * s * v)}`,
  tri: (x, y, s, u, v) => `M${x} ${r(y - s * v)}l${r(0.87 * s * u)} ${r(1.5 * s * v)}h${r(-1.74 * s * u)}z`,
  square: (x, y, s, u, v) => `M${r(x - s * 0.9 * u)} ${r(y - s * 0.9 * v)}h${r(1.8 * s * u)}v${r(1.8 * s * v)}h${r(-1.8 * s * u)}z`,
  diamond: (x, y, s, u, v) => `M${x} ${r(y - s * v)}l${r(s * u)} ${r(s * v)}l${r(-s * u)} ${r(s * v)}l${r(-s * u)} ${r(-s * v)}z`,
};
const r = (n: number) => Math.round(n * 10) / 10;
/** Filled whatever its weight: an outline this small closes up. */
const SOLID = ["tri", "square", "diamond"];

/** The points of a path of dots (lib/front/cloud.ts), read from the page. */
function pointsOf(id: string): [number, number][] {
  let [x, y] = [0, 0];
  return [...(document.getElementById(id)?.getAttribute("d") ?? "").matchAll(/([Mm])(-?\d+) ?(-?\d+)h0/g)].map(([, to, a, b]) => {
    [x, y] = to === "M" ? [Number(a), Number(b)] : [x + Number(a), y + Number(b)];
    return [x, y];
  });
}

/**
 * The looks are radios and a stylesheet, and work without this. It adds the marks a look draws in a shape of its own, a
 * cross or a ring or a triangle, from the points already on the page. `id` is the box the looks are in.
 */
export function Shapes({ id }: { id: string }) {
  useEffect(() => {
    const box = document.getElementById(id)!;
    const wide = matchMedia("(width >= 64rem)");
    const held = new Map<string, [number, number][]>();
    const dress = () => {
      const on = box.querySelector<HTMLInputElement>("input:checked");
      if (!on) return;
      box.toggleAttribute("data-over-dark", on.hasAttribute("data-dark"));
      for (const g of box.querySelectorAll<SVGGElement>("g[data-mark]")) {
        g.querySelector("path")?.remove();
        // "cross 1.7 0.7": the shape, its size and its line's width.
        const [kind = "", size, line] = (on.getAttribute(`data-${g.dataset.mark}`) ?? "").split(" ");
        const shape = SHAPES[kind];
        const { width, height } = g.ownerSVGElement!.getBoundingClientRect();
        g.toggleAttribute("data-shaped", !!shape && width > 0);
        if (!shape || !width) continue;
        const from = g.dataset.from!;
        const s = Number(size) * (g.ownerSVGElement!.hasAttribute("data-thin") ? 0.7 : wide.matches ? 1 : 0.86);
        const all = [from, ...(wide.matches ? [`${from}More`] : [])].flatMap((k) => held.get(k) ?? held.set(k, pointsOf(`front-${k}`)).get(k)!);
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", all.map(([x, y]) => shape(x, y, s, 1000 / width, 600 / height)).join(""));
        path.setAttribute("vector-effect", "non-scaling-stroke");
        if (SOLID.includes(kind)) path.setAttribute("data-solid", "");
        else path.style.strokeWidth = `${line}px`;
        g.append(path);
      }
    };
    dress();
    box.addEventListener("change", dress);
    // The marks keep their shape when the window's width, and so the box's stretch, changes.
    const size = new ResizeObserver(dress);
    size.observe(box);
    return () => {
      box.removeEventListener("change", dress);
      size.disconnect();
    };
  }, [id]);
  return null;
}
