import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { AI_MODEL, ANTHROPIC_API_KEYS_ENV, anthropicApiKey } from "@/lib/ai/model";
import { editorForEveryone } from "@/lib/editor-kind-server";
import { folderSwitch } from "@/lib/folder-switch";
import { googleLoginAnswer } from "@/lib/google-login-server";
import { SELLER } from "@/lib/business";
import { checkStorage, checkStripe, type Check } from "@/lib/health";
import { homeForEveryone, planetsForEveryone } from "@/lib/home-switch-server";
import { affiliatesSwitch, graphsSwitch, linesSwitch, openedSwitch, refreshSwitch, storySwitch, tilesSwitch } from "@/lib/pages-switch-server";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { startForEveryone } from "@/lib/start-everyone-server";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/store";
import { themesSwitch } from "@/lib/themes-switch-server";
import { trialSwitch } from "@/lib/trial-switch-server";

export const dynamic = "force-dynamic";

/**
 * Says whether production is wired up: which settings are present (never their values), whether
 * the database has the tables and columns the app uses, and whether the AI key works.
 * Open /api/health after changing anything in Cloudflare.
 *
 * `google` is whether the log-in pages offer Google now: true once Supabase's own settings say the Google provider is on.
 * `googleAnswer` is what this server last heard from those settings (googleLoginAnswer, lib/google-login-server.ts):
 * "on", "off", or "no answer" (no answer in time, an error or a reply it can't read, kept for a minute; or no Supabase
 * set up here), so a false `google` says whether Google is off in Supabase or Supabase didn't answer. Neither changes
 * `ok`: email and password work without Google.
 */

/** Settings the roadmap needs at runtime. Names must match exactly. */
const REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "EXHBT_COOKIE_SECRET",
  "RESEND_API_KEY",
  "EMAIL_FROM",
] as const;

/** Near-miss names someone might type instead of a required one. */
const MISNAMED: Record<string, string> = {
  ANTHROPIC_KEY: ANTHROPIC_API_KEYS_ENV,
  CLAUDE_API_KEY: ANTHROPIC_API_KEYS_ENV,
  SUPABASE_SERVICE_KEY: "SUPABASE_SERVICE_ROLE_KEY",
  SUPABASE_URL: "NEXT_PUBLIC_SUPABASE_URL",
  SUPABASE_ANON_KEY: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  COOKIE_SECRET: "EXHBT_COOKIE_SECRET",
  RESEND_KEY: "RESEND_API_KEY",
};

async function checkDatabase(): Promise<Check> {
  if (!isSupabaseConfigured()) return { ok: false, detail: "Supabase settings missing" };
  const db = supabaseAdmin();
  // The columns the roadmap flow reads and writes, including the latest migration's.
  const probes = [
    db.from("roadmaps").select("id, pending_email, input_json, input_hash, output_json, creator_ip_hash, pending_name, pending_linkedin, projects_unlocked_at, project_swaps_used, plan_confirmed_at").limit(1),
    db.from("project_ideas").select("id").limit(1),
    db.from("events").select("id").limit(1),
    db.from("ai_call_logs").select("id").limit(1),
    db.from("job_profiles").select("id").limit(1),
  ];
  for (const res of await Promise.all(probes)) {
    if (res.error) return { ok: false, detail: res.error.message };
  }
  return { ok: true };
}

async function checkAI(): Promise<Check> {
  const apiKey = anthropicApiKey();
  if (!apiKey) return { ok: false, detail: `${ANTHROPIC_API_KEYS_ENV} is not set` };
  try {
    // Free call: confirms the key is valid and the model is available to it.
    await new Anthropic({ apiKey }).models.retrieve(AI_MODEL);
    return { ok: true };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, detail: "The API key was rejected" };
    if (e instanceof Anthropic.NotFoundError) return { ok: false, detail: `Model ${AI_MODEL} is not available to this key` };
    if (e instanceof Anthropic.APIError) return { ok: false, detail: `Anthropic API error ${e.status}: ${e.message.slice(0, 300)}` };
    return { ok: false, detail: "Could not reach the Anthropic API" };
  }
}

/** Phase 2 settings (docs/phase-2.md section 2): Stripe keys and the two price ids. Presence only. */
const PHASE2_SETTINGS = ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_PRICE_PREMIUM", "STRIPE_PRICE_MAX"] as const;

export async function GET(req: Request) {
  // The editor an ordinary person gets (lib/editor-kind.ts): "page" since the new editor was switched on for everyone
  // on 26 Nov 2026, "classic" while EXHBT_EDITOR puts everyone back. An admin's own choice never shows here, even when
  // an admin asks.
  const editor = await editorForEveryone();
  // ?only=editor answers at once, without the other checks (the end-to-end tests read it, and the full route calls Stripe).
  const only = new URL(req.url).searchParams.get("only");
  if (only === "editor") return NextResponse.json({ editor }, { headers: { "Cache-Control": "no-store" } });
  // The structure an ordinary person gets (lib/portfolio-kind.ts): EXHBT_PORTFOLIO, else the code's default, "steps"
  // (live has said "page" since 15 Dec 2026); never an admin's own choice. ?only=portfolio answers at once, as
  // ?only=editor does.
  const portfolio = await portfolioKindForEveryone();
  if (only === "portfolio") return NextResponse.json({ portfolio }, { headers: { "Cache-Control": "no-store" } });
  // The new themes, "on" or "off" for everyone (EXHBT_THEMES, lib/themes-switch.ts); never what an admin is trying
  // (decision 0054). ?only=themes answers at once too.
  const themes = (await themesSwitch()).on ? "on" : "off";
  if (only === "themes") return NextResponse.json({ themes }, { headers: { "Cache-Control": "no-store" } });
  // Where the start at /build stands for everyone (lib/start-switch.ts): "off", "quiet" or "on". ?only=start answers at once.
  const start = await startForEveryone();
  if (only === "start") return NextResponse.json({ start }, { headers: { "Cache-Control": "no-store" } });
  // The folder import's switch (lib/folder/switch.ts): EXHBT_FOLDER, else "off". ?only=folder answers at once.
  const folder = await folderSwitch();
  if (only === "folder") return NextResponse.json({ folder }, { headers: { "Cache-Control": "no-store" } });
  // Projects that tell a story, tiles with the pages for a job, new graphs, "Refresh your page", job links that show when
  // they've been opened, affiliates and the lines for a job: "on" or "off" for everyone (EXHBT_STORY, EXHBT_TILES, EXHBT_GRAPHS, EXHBT_REFRESH,
  // EXHBT_OPENED, EXHBT_AFFILIATES and EXHBT_LINES, lib/pages-switch-server.ts); never what an admin is trying. ?only=story, ?only=tiles,
  // ?only=graphs, ?only=refresh, ?only=opened, ?only=affiliates and ?only=lines answer at once.
  const story = (await storySwitch()) ? "on" : "off";
  if (only === "story") return NextResponse.json({ story }, { headers: { "Cache-Control": "no-store" } });
  const tiles = (await tilesSwitch()) ? "on" : "off";
  if (only === "tiles") return NextResponse.json({ tiles }, { headers: { "Cache-Control": "no-store" } });
  const graphs = (await graphsSwitch()) ? "on" : "off";
  if (only === "graphs") return NextResponse.json({ graphs }, { headers: { "Cache-Control": "no-store" } });
  const refresh = (await refreshSwitch()) ? "on" : "off";
  if (only === "refresh") return NextResponse.json({ refresh }, { headers: { "Cache-Control": "no-store" } });
  const opened = (await openedSwitch()) ? "on" : "off";
  if (only === "opened") return NextResponse.json({ opened }, { headers: { "Cache-Control": "no-store" } });
  const affiliates = (await affiliatesSwitch()) ? "on" : "off";
  if (only === "affiliates") return NextResponse.json({ affiliates }, { headers: { "Cache-Control": "no-store" } });
  const lines = (await linesSwitch()) ? "on" : "off";
  if (only === "lines") return NextResponse.json({ lines }, { headers: { "Cache-Control": "no-store" } });
  // The free trial, "on" or "off" for everyone (EXHBT_TRIAL, lib/trial-switch.ts). ?only=trial answers at once. It doesn't say whether
  // the database has the trial's table (LAUNCH.md).
  const trial = (await trialSwitch()) ? "on" : "off";
  if (only === "trial") return NextResponse.json({ trial }, { headers: { "Cache-Control": "no-store" } });
  // The new Home and public pages, "on" or "off" for everyone (EXHBT_HOME, lib/home-switch.ts); never what an admin's pass
  // shows them. ?only=home answers at once.
  const home = await homeForEveryone();
  if (only === "home") return NextResponse.json({ home }, { headers: { "Cache-Control": "no-store" } });
  // Home's first screen of planets, "on" or "off" for everyone (EXHBT_PLANETS, lib/planets-switch.ts). It says "off" while the
  // new Home or the new graphs are off, because then nobody gets it. ?only=planets answers at once.
  const planets = (await planetsForEveryone()) ? "on" : "off";
  if (only === "planets") return NextResponse.json({ planets }, { headers: { "Cache-Control": "no-store" } });
  // Whether the founders have given the seller's name and address (SELLER, lib/business.ts), which a paid plan's details must say:
  // "set" or "missing". ?only=seller answers at once.
  const seller = SELLER ? "set" : "missing";
  if (only === "seller") return NextResponse.json({ seller }, { headers: { "Cache-Control": "no-store" } });
  const settings: Record<string, boolean> = Object.fromEntries(REQUIRED.map((k) => [k, Boolean(process.env[k])]));
  // Read under either name (lib/ai/model.ts).
  settings[ANTHROPIC_API_KEYS_ENV] = Boolean(anthropicApiKey());
  const misnamed = Object.entries(MISNAMED)
    .filter(([wrong]) => process.env[wrong])
    .map(([wrong, right]) => `Rename ${wrong} to ${right}`);
  const [database, ai, stripeCheck, storage, googleAnswer] = await Promise.all([
    checkDatabase(),
    checkAI(),
    checkStripe(),
    checkStorage().catch((): Check => ({ ok: false, detail: "Could not reach Supabase Storage" })),
    googleLoginAnswer(),
  ]);
  // As googleLoginOffered says it, from the same answer.
  const google = googleAnswer === "on";
  const ok = Object.values(settings).every(Boolean) && database.ok && ai.ok;
  // Phase 2 is reported but does NOT affect `ok` (or the 503) until payments are meant to be live:
  // when they are, fold phase2 into `ok` here.
  const phase2 = {
    settings: Object.fromEntries(PHASE2_SETTINGS.map((k) => [k, Boolean(process.env[k])])),
    stripe: stripeCheck,
    storage,
  };
  return NextResponse.json(
    { ok, editor, portfolio, start, themes, folder, story, tiles, graphs, refresh, opened, affiliates, lines, trial, home, planets, seller, google, googleAnswer, settings, misnamed, database, ai, phase2 },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
