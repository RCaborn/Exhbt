import { LIMITS } from "@/lib/exhbt/blocks";

/** The two boxes for a project's tile (decision 0050), in both editors. The names are the ones the list of things to fix uses (model.ts). */
export const TILE = [
  { key: "result", label: "Your result, in a few words", hint: `Your tile's title, up to ${LIMITS.tile.resultWords} words.` },
  { key: "line", label: "The line under your result", hint: `Up to ${LIMITS.tile.lineWords} words.` },
] as const;
