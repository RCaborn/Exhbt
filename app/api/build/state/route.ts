import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { startAccount } from "@/lib/start-account";
import { buildFound, isBuildId } from "@/lib/start-draft";
import { startOpen } from "@/lib/start-switch-server";
import type { StartState } from "@/lib/start-types";

const reply = (body: StartState | { error: string }, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

/**
 * What the person signed in has and may do now, asked by the start before it uploads anything and before every "Try
 * again". With ?build=<buildId>, also what became of that build. Only ever about the person asking: a buildId that is
 * somebody else's reads as one that made nothing.
 */
export async function GET(req: NextRequest) {
  if (!(await startOpen())) return reply({ error: "Not found" }, 404);
  const user = await getCurrentUser();
  if (!user) return reply({ error: "Not signed in" }, 401);
  const build = req.nextUrl.searchParams.get("build");
  const [account, found] = await Promise.all([startAccount(user), isBuildId(build) ? buildFound(user.id, build) : null]);
  return reply({ ...account, build: found });
}
