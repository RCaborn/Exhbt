import { many } from "./say";

/**
 * THE LAST THING SOMEBODY DID, in words (decision 0061). Read from the newest of their events that is an act of theirs, and
 * from what they have. An event that is ours, such as a claim held while a draft runs, has no words here and is passed over.
 */
const DID: Record<string, string> = {
  signup_completed: "Signed up",
  roadmap_completed: "Made a roadmap",
  roadmap_failed: "Tried a roadmap that failed",
  projects_gate_viewed: "Looked at the project ideas’ sign-up",
  projects_unlocked: "Opened their project ideas",
  project_swapped: "Swapped a project idea",
  plan_kept: "Kept their project ideas",
  upgrade_clicked: "Pressed to upgrade",
  subscription_changed: "Changed plan",
  trial_started: "Started a free trial",
  start_now_requested: "Went to pay",
  username_claimed: "Picked their link",
  build_account_done: "Gave an email at the start",
  build_started: "Started building at the start",
  build_failed: "Had a build fail at the start",
  build_saved_for_later: "Saved a file for later",
  exhbt_draft_failed: "Tried a draft that failed",
  exhbt_rewritten: "Had AI rewrite a part",
  exhbt_rewrite_failed: "Tried a rewrite that failed",
  file_uploaded: "Added a file",
  figure_picked: "Asked for a figure from their work",
  figure_added: "Added a figure from their work",
  graph_asked: "Asked for a graph",
  job_link_created: "Made a job link",
  job_link_fetched: "Read in a job advert",
  job_link_copied: "Copied a job link",
  job_lines_written: "Had AI write lines for a job",
  teammate_invited: "Invited a teammate",
  teammate_joined: "Joined a teammate’s project",
  intro_suggested: "Had AI suggest an intro",
  exhbt_published: "Published a project",
};
/** These two say what became of it, which the event alone doesn't. */
const DRAFTED = ["exhbt_drafted", "build_done", "build_next"];
/** The start builds an exhbt with or without a project in it, so these don't say there ever was one. */
const BUILT = ["build_done", "build_next"];

/** Whether an event is something they did, and has words. */
export const saysSomething = (name: string): boolean => Object.hasOwn(DID, name) || DRAFTED.includes(name);

export type Did = { lastEvent: string | null; projects: number; published: number; roadmaps: number };
export function lastDid({ lastEvent, projects, published, roadmaps }: Did): string {
  if (lastEvent && DRAFTED.includes(lastEvent)) return projects === 0 ? (BUILT.includes(lastEvent) ? "Built their exhbt, no project in it" : "Drafted a project, since deleted") : published >= projects ? `Has ${many(published, "project", "projects")} published` : published ? "Drafted another project" : "Drafted a project, not published";
  const said = lastEvent && Object.hasOwn(DID, lastEvent) ? DID[lastEvent] : undefined;
  if (said && lastEvent !== "signup_completed") return said;
  if (published) return `Has ${many(published, "project", "projects")} published`;
  if (projects) return `Has ${many(projects, "project", "projects")}, not published`;
  if (roadmaps) return `Has ${many(roadmaps, "roadmap", "roadmaps")}`;
  return said ? "Signed up, nothing since" : "Nothing yet";
}
