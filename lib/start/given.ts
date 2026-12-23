import { usernameClaimProblem } from "@/lib/hosts";
import { isSeen, tidyLink, tidyName } from "@/lib/link-suggest";

/**
 * A name and an address typed on Home or the ads page, handed to the start. They go after the # of its address, which a
 * browser never sends to a server, so neither is in a log. The start reads them once and takes them off its address.
 */
export type Given = { name: string; link: string | null };

/** What Start.tsx's page looks for before anything is drawn, so the first question isn't seen on the way past. */
export const GIVEN = "#name=";

export const givenHash = ({ name, link }: Given): string => `#${new URLSearchParams({ name, ...(link ? { link } : {}) })}`;

/**
 * What an address carries, or null. Anybody can write a link, so both are tidied and an address nobody could claim is left
 * out. `max` is the longest name a profile takes: passed in, because its file brings a large library with it and Home
 * loads this one.
 */
export function readGiven(hash: string, max: number): Given | null {
  if (!hash.startsWith(GIVEN)) return null;
  const said = new URLSearchParams(hash.slice(1));
  const name = tidyName(said.get("name") ?? "", max).trim();
  if (!isSeen(name)) return null;
  const link = tidyLink(said.get("link") ?? "");
  return { name, link: link && !usernameClaimProblem(link) ? link : null };
}
