import "server-only";
import { cookies } from "next/headers";

/**
 * Which of the parts are on for everyone, as far as one browser is told, in development only: any of "story", "tiles",
 * "graphs", "refresh", "opened", "affiliates", "lines" and "trial", joined by full stops, or "off" for none (app/dev/pages). It wins over the
 * variables, as the other parts' cookies do. For ./pages-switch-server.ts, ./opened-switch-server.ts,
 * ./affiliates-switch-server.ts, ./lines-switch-server.ts and ./trial-switch-server.ts.
 */
export const PAGES_COOKIE = "exhbt-dev-pages";
export async function told(part: "story" | "tiles" | "graphs" | "refresh" | "opened" | "affiliates" | "lines" | "trial", said: () => boolean): Promise<boolean> {
  const here = process.env.NODE_ENV === "production" ? undefined : (await cookies()).get(PAGES_COOKIE)?.value;
  return here === undefined ? said() : here.split(".").includes(part);
}
