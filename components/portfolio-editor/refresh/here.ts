import type { ReactNode } from "react";
import { atom, type Atom } from "@/components/exhbt-editor/atom";
import type { Runtime } from "../runtime";

/** What a visit keeps of a refresh, for the parts that are fetched and the few lines that are not (./editor.tsx). */
type Here = {
  /** "Your last changes were not saved" is under the bar (Notices.tsx), so the offer waits (`Around`, lib/updates.ts). */
  unsaved: boolean;
  /** They have answered since the page was opened. */
  answered: boolean;
  /** The view a look is tried on in, once it has been fetched (./open.tsx). */
  view: ReactNode;
  /** Its parts couldn't be fetched, so the editor is as it is with the switch off. */
  missing: boolean;
};

const atoms = new WeakMap<Runtime, Atom<Here>>();
/** One to an editor. */
export function hereOf(rt: Runtime): Atom<Here> {
  const a = atoms.get(rt) ?? atom<Here>({ unsaved: false, answered: false, view: null, missing: false });
  atoms.set(rt, a);
  return a;
}

/** Marks the entry the open view has in the browser's history. With one of its own, Back closes the view and leaves the page where it is. */
export const TRYING = "exhbtTrying";
/** Whether the browser is on that entry. */
export const onTrying = (): boolean => Boolean((history.state as Record<string, unknown> | null)?.[TRYING]);
