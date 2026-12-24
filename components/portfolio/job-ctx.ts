import type { CSSProperties, ReactNode } from "react";
import type { WallEdit } from "./tiles/tile-ctx";

/*
 * The slots of a job link's page (JobLinkView.tsx) for the portfolio editor, which edits that page where it
 * sits (decision 0031, "The adapter", the pattern PortfolioHome's `edit` set: home-ctx.ts). Types only: no
 * "use client", no values, safe to import anywhere. No public page passes the adapter, so the job page an
 * employer opens is drawn exactly as before; the parity gate's job-link target holds it to that.
 */

/** One pick as the page draws it: its place in the order, its title, and the classes of its <li> (and where a new theme puts it). */
export type JobPickSlot = { id: string; index: number; count: number; title: string; className: string; style?: CSSProperties };

/** The intro, typed in place: paragraphs in the page's own type, each set with `paraClass`. */
export type JobIntroSlot = { value: string; label: string; placeholder: string; paraClass: string };

export type JobEdit = {
  /** A pick as its own <li data-card>, the item that is dragged: `children` are the card and its reason, as the page draws them. */
  pick(s: JobPickSlot, children: ReactNode): ReactNode;
  /** The intro's paragraphs, always drawn while editing (an empty intro shows its placeholder). */
  intro(s: JobIntroSlot): ReactNode;
  /** After the last pick, inside the list (as <li>s): what only the owner sees there. */
  owner(): ReactNode;
  /** On a page of tiles (decision 0049), a tile as its own item, with its size and what it shows. Without it, `pick` draws it. */
  wall?: Pick<WallEdit, "tile">;
};
