import "server-only";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { startWaysIn } from "@/lib/start-everyone-server";

/** The one action on the new pages, under its one label (decision 0051). */
export const ACTION = "Build your exhbt";

/** Where it leads: the start while its ways in are open, else where today's button on Home leads. */
export async function actionHref(): Promise<"/build" | "/portfolio" | "/exhbts/new"> {
  if (await startWaysIn()) return "/build";
  return (await portfolioKindForEveryone()) === "page" ? "/portfolio" : "/exhbts/new";
}
