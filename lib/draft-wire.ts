import type { DraftRefusal } from "./start-types";

/**
 * What POST /api/exhbts/draft says back, and how long a draft may take. No server code, so the page that asks can import
 * it. The reasons themselves are DraftRefusal in lib/start-types.ts, which the start reads too.
 */

/** The longest the AI may take over one draft, every try together. */
export const DRAFT_AI_MS = 120_000;
/** How long one running draft holds a person's place (lib/drafting.ts). Above the AI's time, with a minute for the saving. */
export const DRAFT_RUNS_SECONDS = 180;

export type { DraftRefusal } from "./start-types";

/** A draft, as the folder page reads it. `title`, `steps` and `toCheck` are there while the folder switch isn't off. */
export interface DraftAnswer {
  id: string;
  title: string;
  /** The flowchart's steps by name, in order. Empty when the layout draws none. */
  steps: string[];
  /** Numbers not found in the material. */
  unverified: string[];
  /** How many numbers wait for the person. */
  toCheck: number;
  format: string;
  formatReason?: string;
}

/** Every refusal, whatever the switches say: a sentence to show, and why. `upgradeTo` comes with "used" and "room" only. */
export interface DraftRefused {
  error: string;
  why: DraftRefusal;
  upgradeTo?: string | null;
}
