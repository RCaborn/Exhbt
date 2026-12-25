import "server-only";
import { openedSwitch } from "../opened-switch-server";
import { getStore } from "../store";

/**
 * Whether this person's job links are counted as they are opened (decision 0059): everyone's once the switch is on, and an
 * admin's own before that, whoever is visiting. A page is never lost to not knowing: then it isn't counted.
 */
export async function isCounted(ownerId: string): Promise<boolean> {
  if (await openedSwitch()) return true;
  try {
    return await getStore().isAdmin(ownerId);
  } catch (e) {
    console.error("whether a job link is counted could not be read", (e as Error).message);
    return false;
  }
}
