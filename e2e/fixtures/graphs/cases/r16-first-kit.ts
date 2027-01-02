import { askedOf as drawnFrom } from "@/lib/graphs/asked";
import type { Checked } from "@/components/graphs/draw";
import { paperOf } from "@/lib/graphs/paper";
import type { Material } from "@/lib/graphs/read-all";
import { plan } from "./r15-asked-kit";

type Answer = { g: Checked; how?: Checked } | { cant: string };
/** What a plan comes to, with the second view where there is one. */
export function askedOf(m: Material, p: Parameters<typeof plan>[0]): Answer {
  const { paper } = paperOf(m);
  return drawnFrom(paper.m, paper, plan(p));
}
export const asked = (q: Answer): q is { g: Checked; how?: Checked } => "g" in q;
