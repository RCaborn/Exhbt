import "server-only";
import { cookies } from "next/headers";
import { FOLDER_COOKIE, folderSwitchFor, type FolderSwitch } from "./folder/switch";
import { isPhase2Enabled } from "./site";

export { getsChecks, type FolderSwitch } from "./folder/switch";

/**
 * The folder import's switch on this request (lib/folder/switch.ts). EXHBT_FOLDER is read each time, so changing it in the
 * Cloudflare dashboard needs no build. That lasts until the next deploy, which sets it to what wrangler.jsonc says.
 */
export async function folderSwitch(): Promise<FolderSwitch> {
  const production = process.env.NODE_ENV === "production";
  return folderSwitchFor({
    variable: process.env.EXHBT_FOLDER,
    production,
    phase2: isPhase2Enabled(),
    devCookie: production ? undefined : (await cookies()).get(FOLDER_COOKIE)?.value,
  });
}
