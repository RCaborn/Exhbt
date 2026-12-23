import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { getCurrentUser } from "@/lib/auth";
import { countFromConnection } from "@/lib/connection-limit";
import { USERNAME_RE, usernameClaimProblem } from "@/lib/hosts";
import { startOpen } from "@/lib/start-switch-server";
import { LINK_NAMES_MAX, type LinkAnswer, type LinkChecked } from "@/lib/start-types";
import { getStore, type UsernameLookup } from "@/lib/store";

const Body = z.object({ names: z.array(z.string().max(60)).min(1).max(LINK_NAMES_MAX) });

const reply = (body: LinkChecked | { error: string }, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

/**
 * Whether link names can be had, for the start at /build, signed in or not (decision 0045). A POST, so the names are in
 * no address and no request log; and nothing of them is kept, only a count for the connection
 * (CONNECTION_LIMITS.build_link_checked). A name that is held, one that still leads to someone, one we keep back and
 * one that can't be a link are all "not-free".
 */
export async function POST(req: Request) {
  if (!(await startOpen())) return reply({ error: "Not found" }, 404);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply({ error: `Send 1 to ${LINK_NAMES_MAX} names.` }, 400);
  if (!(await countFromConnection("build_link_checked"))) return reply({ error: "We can't check that right now." }, 429);

  const user = await getCurrentUser();
  const store = getStore();
  const mine = user ? (await store.getPortfolioProfile(user.id)).username : null;
  const names = [...new Set(parsed.data.names.map((n) => n.trim().toLowerCase()))];
  const checked = await Promise.all(
    names.map(async (name) => {
      // A name we keep back is looked up like any other, so how long the answer takes doesn't tell it from one held.
      const found = USERNAME_RE.test(name) ? await store.lookupUsername(name) : null;
      return { name, answer: answerFor(name, found, user?.id, mine) };
    }),
  );
  return reply({ names: checked });
}

function answerFor(name: string, found: UsernameLookup, userId: string | undefined, mine: string | null): LinkAnswer {
  if (found && ("userId" in found ? found.userId === userId : found.redirectTo === mine)) return "yours";
  return found || usernameClaimProblem(name) ? "not-free" : "free";
}
