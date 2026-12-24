/**
 * The switch for the folder import (decision 0048): the rule and nothing else, as lib/start-switch.ts is for the start.
 * lib/folder-switch.ts reads the request, and the tests run this as it ships (e2e/folder-shared.spec.ts).
 *
 *  - "off": /exhbts/new?start=folder opens the chooser, nothing links to it, and new drafts keep the older rules. What
 *    anything but the two words below gives, and no variable at all.
 *  - "quiet": the page works for anyone signed in who has its address. Nothing links to it. Drafts made there follow the
 *    new rules, and the privacy page says what is sent.
 *  - "on": the same, the ways in show, and every new AI draft follows the new rules. On live since 24 Dec 2026, from
 *    wrangler.jsonc.
 */
export type FolderSwitch = "off" | "quiet" | "on";

/** Development only: stands in for the variable EXHBT_FOLDER, for one browser (app/dev/folder). Never read in production. */
export const FOLDER_COOKIE = "exhbt-folder";

export const isFolderSwitch = (v: unknown): v is FolderSwitch => v === "off" || v === "quiet" || v === "on";

export type FolderFacts = {
  /** The runtime variable EXHBT_FOLDER as it is set, if it is. */
  variable: string | undefined;
  /** process.env.NODE_ENV is "production". */
  production: boolean;
  /** isPhase2Enabled(). The page makes projects, so without Phase 2 it is off whatever the variable says. */
  phase2: boolean;
  /** The development cookie (FOLDER_COOKIE), if the browser sent one. */
  devCookie?: string;
};

export function folderSwitchFor({ variable, production, phase2, devCookie }: FolderFacts): FolderSwitch {
  if (!phase2) return "off";
  const said = !production && isFolderSwitch(devCookie) ? devCookie : variable;
  return isFolderSwitch(said) ? said : "off";
}

/** Whether a new AI draft gets `checks` (lib/exhbt/blocks.ts), and so has more to check before it can be published. */
export const getsChecks = (s: FolderSwitch, from?: "folder"): boolean => s === "on" || (s === "quiet" && from === "folder");
