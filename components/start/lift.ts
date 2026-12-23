import type { Stage } from "./stage";

/** Where the address was on the sheet as "Make it mine" was pressed, for its flight to the page (./Address.tsx). */
export type Lifted = { link: string; left: number; middle: number; px: number };

const lifted = new WeakMap<Stage, Lifted>();
export const lift = (stage: Stage, from: Lifted) => void lifted.set(stage, from);
/** Takes it, so it flies once. */
export function takeLifted(stage: Stage): Lifted | null {
  const from = lifted.get(stage) ?? null;
  lifted.delete(stage);
  return from;
}
