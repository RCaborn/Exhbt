import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { isAdmin } from "./admin";
import { getCurrentUser } from "./auth";
import { triesOut, TRY_OWN_COOKIE, type OwnPart } from "./try-first";

/**
 * Whether the person asking is an admin trying this part in this browser (lib/try-first.ts). Asked once for
 * each page drawn; a server action asks again.
 *
 * It reads the request, so no public page may reach this file, or it would be drawn again for every visitor
 * (e2e/try-first-rules.spec.ts follows the imports).
 */
export const tryingOut = cache(async (part: OwnPart): Promise<boolean> =>
  triesOut(part, { own: (await cookies()).get(TRY_OWN_COOKIE)?.value, admin: async () => isAdmin(await getCurrentUser()) }),
);
