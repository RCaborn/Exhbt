/**
 * The three finishes of the proof at /lab/finish-proof, and the only place their values are written.
 * The page turns each into CSS variables on its `[data-finish]` wrapper (finish-proof.css reads them)
 * and prints the same strings in its table, so what Rory sees and what the theme job copies are one thing.
 *
 * B and C are one recipe at two strengths: light is added, never hue. Every colour in a value is white
 * or ink (#0E0F12) at a low alpha, except the hero ground, which mixes a little of the brand's mint
 * into white. Nothing here is blur, glass, glow or a bevel.
 */
export type FinishId = "a" | "b" | "c";

export type Token = {
  /** The name it would take in themes/exhbt/exhbtTheme.ts. */
  name: string;
  /** What it does, for the table. */
  use: string;
  values: Record<FinishId, string>;
};

const NONE = "none";

export const FINISHES: { id: FinishId; name: string; line: string }[] = [
  { id: "a", name: "A. Matte", line: "Today, unchanged." },
  { id: "b", name: "B. Light satin", line: "A hint of light and depth." },
  { id: "c", name: "C. A little more", line: "The same recipe, one step up." },
];

export const TOKENS: Token[] = [
  {
    name: "--finish-light",
    use: "Top light on the mint button: a background image over the button's own colour.",
    values: {
      a: NONE,
      b: "linear-gradient(180deg, rgb(255 255 255 / 0.22) 0%, rgb(255 255 255 / 0) 62%)",
      c: "linear-gradient(180deg, rgb(255 255 255 / 0.32) 0%, rgb(255 255 255 / 0) 66%)",
    },
  },
  {
    name: "--finish-edge",
    use: "The 1px inner highlight on a button's top edge.",
    values: {
      a: NONE,
      b: "inset 0 1px 0 rgb(255 255 255 / 0.45)",
      c: "inset 0 1px 0 rgb(255 255 255 / 0.65)",
    },
  },
  {
    name: "--shadow-button",
    use: "Under a button at rest.",
    values: {
      a: NONE,
      b: "0 1px 2px rgb(14 15 18 / 0.10)",
      c: "0 1px 2px rgb(14 15 18 / 0.12), 0 4px 10px -4px rgb(14 15 18 / 0.16)",
    },
  },
  {
    name: "--shadow-button-hover",
    use: "Under a button when pointed at. Pressed takes no light and no shadow.",
    values: {
      a: NONE,
      b: "0 1px 2px rgb(14 15 18 / 0.12), 0 3px 8px -3px rgb(14 15 18 / 0.14)",
      c: "0 1px 2px rgb(14 15 18 / 0.14), 0 6px 14px -5px rgb(14 15 18 / 0.20)",
    },
  },
  {
    name: "--shadow-rest",
    use: "Under a card that lies in the page (a roadmap row, a plan card).",
    values: {
      a: NONE,
      b: "0 1px 2px rgb(14 15 18 / 0.04), 0 6px 16px -8px rgb(14 15 18 / 0.08)",
      c: "0 1px 2px rgb(14 15 18 / 0.05), 0 10px 24px -10px rgb(14 15 18 / 0.13)",
    },
  },
  {
    name: "--finish-surface",
    use: "A card's ground: white, falling a whisper towards its foot.",
    values: {
      a: NONE,
      b: "linear-gradient(180deg, rgb(14 15 18 / 0) 45%, rgb(14 15 18 / 0.012) 100%)",
      c: "linear-gradient(180deg, rgb(14 15 18 / 0) 35%, rgb(14 15 18 / 0.022) 100%)",
    },
  },
  {
    name: "--shadow-bar",
    use: "Under the site header, with its hairline kept.",
    values: {
      a: NONE,
      b: "0 6px 16px -12px rgb(14 15 18 / 0.10)",
      c: "0 8px 22px -12px rgb(14 15 18 / 0.17)",
    },
  },
  {
    name: "--finish-ground",
    use: "The hero's ground: a little mint in white at the top, plain white by the button.",
    values: {
      a: NONE,
      b: "linear-gradient(180deg, color-mix(in srgb, #4FE9B4 5%, #FFFFFF) 0%, #FFFFFF 72%)",
      c: "linear-gradient(180deg, color-mix(in srgb, #4FE9B4 9%, #FFFFFF) 0%, #FFFFFF 78%)",
    },
  },
];

/** The finish's values as CSS variables for its wrapper. */
export function finishVars(id: FinishId): React.CSSProperties {
  return Object.fromEntries(TOKENS.map((t) => [t.name, t.values[id]])) as React.CSSProperties;
}
