import "server-only";
import { folderSwitch, type FolderSwitch } from "./folder-switch";
import { isPhase2Enabled } from "./site";
import { tryingOut } from "./try-first-server";

/**
 * What the person asking gets of the folder import: what everyone gets (folderSwitch), and "on" for an admin trying it in
 * this browser (decision 0054). /api/health and the privacy page say what everyone gets, so they ask folderSwitch.
 */
export async function folderHere(): Promise<FolderSwitch> {
  const now = await folderSwitch();
  return now !== "on" && isPhase2Enabled() && (await tryingOut("folder")) ? "on" : now;
}
