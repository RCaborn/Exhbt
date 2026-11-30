/**
 * The idea a person chose on a roadmap, carried through a log-in and back (components/roadmap/BuildThis.tsx). Pressing an
 * idea's "Email me a link" signed out sends a link whose `next` names the idea twice:
 *  - in the query, `idea`: its id and a short check of its title. The page reads it on the server and marks that idea's
 *    card as the one chosen. A swap keeps the slot's id and changes what is in it (swapProjectIdea, lib/store.ts), so the
 *    title is checked too: a slot swapped since then is not marked. Nothing else is read from it, and it is never printed;
 *  - in the fragment, the anchor on the card's line and buttons (IdeaCard), so the browser opens the page with them in
 *    view, on a phone as on a laptop.
 * Pure, so the pages, the client parts and the tests share it.
 */
type Idea = { id: string; title: string };

/** FNV-1a over the title, in base 36: a check that the slot still holds the same idea, not a secret. */
function titleCheck(title: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < title.length; i++) {
    h ^= title.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** The id of an idea's line and buttons on its card (IdeaCard's `anchor`), which the fragment of a link back to it names. */
export const ideaAnchor = (id: string) => `idea-${id}`;

/** What a link back to an idea carries as `idea`. */
export const chosenParam = (idea: Idea) => `${idea.id}.${titleCheck(idea.title)}`;

/** Whether `param` (the page's `idea`, as the query gave it) names this idea as it is now. */
export function isChosen(param: string | string[] | undefined, idea: Idea): boolean {
  return typeof param === "string" && param === chosenParam(idea);
}

/**
 * Where an idea's "Email me a link" comes back to: the roadmap's Projects view, or the saved ideas (`savedId`), with
 * the idea chosen and in view.
 */
export function chosenNext(idea: Idea, where: { roadmapId: string } | { saved: true }): string {
  const q = new URLSearchParams("saved" in where ? { idea: chosenParam(idea) } : { view: "projects", idea: chosenParam(idea) });
  const path = "saved" in where ? "/roadmap/saved" : `/roadmap/${where.roadmapId}`;
  return `${path}?${q}#${ideaAnchor(idea.id)}`;
}
