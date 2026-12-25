import { HIDDEN_PRIVATE } from "@/lib/link-rules";
import { SECTION_NAMES, type SectionKey } from "@/lib/portfolio-layout";

/*
 * Every word the sections and tiles draw (brief F), in one place, so the design plan's changes to the
 * vision, the Add tile, the hidden row and the owner-only tiles (decision 0033) are made here and
 * nowhere else. Plain British English, "exhbt" in lower case, and no plan figure typed in: counts come
 * from the loader (`addRoom`, read from lib/entitlements.ts through the plan rules).
 *
 * Undo's labels are past tense and lower case ("moved Experience"): the bar's button reads
 * "Undo: moved Experience".
 */

export const sectionName = (k: SectionKey): string => SECTION_NAMES[k];

/** A section by its name; on a wall of tiles (decision 0050) every project is in the one area. */
export const drawnName = (k: SectionKey, wall: boolean): string => (wall && (k === "featured" || k === "work") ? "My work" : sectionName(k));

export const W = {
  /* ---------- A section's toolbar ---------- */
  sectionTools: (n: string) => `${n}: arrange`,
  grip: (n: string) => `Drag ${n}`,
  gripTip: (n: string) => `Drag ${n}, or press Space and use the arrow keys`,
  sectionUp: (n: string) => `Move ${n} up`,
  sectionDown: (n: string) => `Move ${n} down`,
  sectionRemove: (n: string) => `Remove ${n}`,
  sectionMore: (n: string) => `More for ${n}`,
  firstAlready: (n: string) => `${n} is already at the top`,
  lastAlready: (n: string) => `${n} is already at the bottom`,
  keepOne: "Your exhbt keeps at least one section.",
  keepWork: "Your exhbt always shows your work.",
  keepAnchor: "Your exhbt keeps your work, your best piece of work or Get in touch.",
  moved: (n: string) => `moved ${n}`,
  removed: (n: string) => `removed ${n}`,
  added: (n: string) => `added ${n}`,
  saidMoved: (n: string, at: number, of: number) => `${n} moved to position ${at} of ${of}.`,
  saidRemoved: (n: string) => `${n} removed. Undo puts it back with its words.`,
  saidAdded: (n: string) => `${n} added at the end of your exhbt.`,

  /* ---------- Add a section ---------- */
  addSection: "Add a section",
  addSectionAllOn: "Every section is on your exhbt",
  onPageAlready: "Already on your exhbt",
  seePlans: "See plans",
  comparePlans: "Compare plans",

  /* ---------- Dragging ---------- */
  sectionsHelp: "To pick up a section, press Space on its grip. Use the arrow keys to move it, then press Space to drop it. Press Escape to cancel.",
  tilesHelp: "To pick up a project, press Space on its grip. Use the arrow keys to move it, then press Space to drop it. Press Escape to cancel.",
  pickedUp: (n: string, at: number, of: number) => `Picked up ${n}. Position ${at} of ${of}.`,
  over: (n: string, at: number, of: number) => `${n} is over position ${at} of ${of}.`,
  dropped: (n: string, at: number, of: number) => `Dropped ${n}. Position ${at} of ${of}.`,
  stays: (n: string, at: number, of: number) => `Dropped ${n}. It stays at position ${at} of ${of}.`,
  cancelled: (n: string, at: number, of: number) => `Cancelled. ${n} is back at position ${at} of ${of}.`,

  /* ---------- An exhbt's tile ---------- */
  tileTools: (t: string) => `${t}: arrange`,
  open: (t: string) => `Open ${t}`,
  star: (t: string) => `Star ${t}`,
  starTip: "Show it large at the top, as your best piece of work",
  unstar: (t: string) => `Take the star off ${t}`,
  hide: (t: string) => `Hide ${t}`,
  hideTip: "Take it off your exhbt. It keeps its link.",
  /** On a plan with no public page, where nothing has a link that opens. */
  hideTipPrivate: "Take it off your exhbt.",
  show: (t: string) => `Show ${t}`,
  tileMore: (t: string) => `More for ${t}`,
  tileUp: "Move up",
  tileDown: "Move down",
  tileFirst: "Already first",
  tileLast: "Already last",
  draft: "Draft",
  draftTip: "Only you can see a draft",
  starred: (t: string) => `starred ${t}`,
  unstarred: (t: string) => `took the star off ${t}`,
  hid: (t: string) => `hid ${t}`,
  showed: (t: string) => `showed ${t}`,
  movedTile: (t: string) => `moved ${t}`,
  saidHid: (t: string) => `${t} hidden. It is in the row under your work, with Show.`,
  saidShowed: (t: string) => `${t} is back on your exhbt.`,
  saidStarred: (t: string) => `${t} now shows as your best piece of work.`,
  saidUnstarred: (t: string) => `${t} is back with the rest of your work.`,

  /* ---------- A draft with something left to check (decision 0048) ---------- */
  checkNumbers: (n: number) => (n === 1 ? "Check 1 number" : `Check ${n} numbers`),
  numbersToCheck: (n: number) => (n === 1 ? "1 number to check" : `${n} numbers to check`),
  readThrough: "Read it through",
  nothingLeft: "Nothing left to check",

  /* ---------- What only the owner sees ---------- */
  ownerOnly: "Only you can see this",
  overLimit: "Over your plan's limit",
  // Its link is closed as well: visibleOnPortfolio (lib/plan-rules.ts) decides both.
  overLimitWhy: "Your plan shows fewer, so its link doesn't open. Nothing is deleted.",
  finish: "Finish and publish",
  openIt: "Open",
  showShort: "Show",
  hiddenHeading: "Hidden from your exhbt",
  hiddenWhy: "Visitors don't see these here. Each one still works at its link.",
  hiddenWhyPrivate: HIDDEN_PRIVATE,

  /* ---------- Add an exhbt ---------- */
  addHeading: "Your next project goes here",
  addExhbt: "Add a project",
  addWhat: "Each one you add shows here, as a short, checked write-up with its key result.",
  room: (used: number, limit: number, plan: string) => `${used} of ${limit} on ${plan}`,
  seePlansUpgrade: "See plans",
  freeNote: "On your plan a project stays a draft that only you can see.",

  /* ---------- The vision ---------- */
  visionAdd: "Add a project",
  /** The folder import's row on the chooser, by the same words (decision 0048): a phone gives files, not a folder. */
  visionFolder: "Start from a folder",
  visionFiles: "Start from your files",

  /* ---------- Lines of education and experience ---------- */
  lineTools: (kind: "education" | "experience", n: number) => `${kind === "education" ? "Education" : "Experience"} line ${n}`,
  addLine: (kind: "education" | "experience") => (kind === "education" ? "Add a course or qualification" : "Add a role"),
  lineUp: (n: number) => `Move line ${n} up`,
  lineDown: (n: number) => `Move line ${n} down`,
  lineRemove: (n: number) => `Remove line ${n}`,
  addedLine: (kind: "education" | "experience") => (kind === "education" ? "added a line of education" : "added a role"),
  movedLine: (n: number) => `moved line ${n}`,
  removedLine: (n: number) => `removed line ${n}`,
  yearHint: "This shows as part of the line: use a year, like 2024, or 2021 to 2024",
} as const;
