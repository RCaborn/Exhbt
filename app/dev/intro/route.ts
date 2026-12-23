import { NextResponse, type NextRequest } from "next/server";
import { suggestIntroAction } from "@/app/(app)/portfolio/actions";
import { loadPortfolioData } from "@/app/(app)/portfolio/load";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Development and tests only (no Supabase, not production): what the server answers "Suggest an intro" with, and what
 * it tells the portfolio's builder of the job or industry the signed-in person wants, for e2e/bios.spec.ts. Both go
 * through the app's own code, so a test needs no button.
 *   GET  /dev/intro                    { aimKnown, aimFrom }, as /portfolio is given them (load.ts)
 *   POST /dev/intro { draft?, aim? }   suggestIntroAction's answer
 */
const notHere = () => isSupabaseConfigured() || process.env.NODE_ENV === "production";

export async function GET() {
  if (notHere()) return new NextResponse("Not found", { status: 404 });
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Sign in first", { status: 401 });
  const { aimKnown, aimFrom } = await loadPortfolioData(user.id, null);
  return NextResponse.json({ aimKnown, aimFrom });
}

export async function POST(req: NextRequest) {
  if (notHere()) return new NextResponse("Not found", { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { draft?: unknown; aim?: string };
  return NextResponse.json(await suggestIntroAction(body.draft, body.aim));
}
