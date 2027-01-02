import { NextResponse, type NextRequest } from "next/server";
import { LANDINGS } from "@/lib/landings";
import { hourOf } from "@/lib/page-counts";
import { getStore, isSupabaseConfigured, memorySnapshot } from "@/lib/store";

/**
 * Development only (no Supabase, not production): made-up visits and people for looking at the admin board (decision 0061).
 *   POST /dev/board?visits=900[&people=46][&seed=7]  that many visits over the last week, walking through our own pages, and
 *                                                    that many people who gave an email, some of whom paid and published
 *   POST /dev/board?waiting=1                        one person whose only project was drafted three days ago, and their email
 *   POST /dev/board?clear=1                          takes away every view, press and landing page's new account the store holds, and these people
 * The same seed walks the same way. No test uses `clear`: other specs count what is in the store the whole run shares.
 */
const PEOPLE = "board-";
const FIRST: [string, number][] = [["/", 62], ["/what-is-an-exhbt", 9], ["/pricing", 5], ["/demo", 10], ["/start", 8], ["/go/roadmap", 7], ["/go/cv", 7], ["/go/video", 7], ["/universities", 3], ["portfolio", 9], ["/:other", 2]];
const SITES: [string, number][] = [["google.com", 38], ["linkedin.com", 22], ["", 22], ["tiktok.com", 11], ["careers.leeds.ac.uk", 6], ["reddit.com", 2], ["instagram.com", 4]];
const LEFT = "";
const NEXT: Record<string, [string, number][]> = {
  "/": [[LEFT, 53], ["/build", 9], ["/demo", 19], ["/what-is-an-exhbt", 10], ["/pricing", 7], ["/universities", 2]],
  "/demo": [[LEFT, 48], ["/demo/small-planets", 20], ["/demo/power-demand", 9], ["/", 14], ["/build", 5], ["/how-to-read-an-exhbt", 4]],
  "/demo/small-planets": [[LEFT, 50], ["/demo", 40], ["/build", 10]],
  "/demo/power-demand": [[LEFT, 60], ["/demo", 35], ["/build", 5]],
  "/what-is-an-exhbt": [[LEFT, 42], ["/demo", 30], ["/build", 8], ["/", 20]],
  "/how-to-read-an-exhbt": [[LEFT, 60], ["/demo", 32], ["/build", 8]],
  "/pricing": [[LEFT, 60], ["/build", 11], ["/", 18], ["/demo", 11]],
  "/universities": [[LEFT, 70], ["/", 30]],
  "/start": [[LEFT, 72], ["/build", 28]],
  "/go/roadmap": [[LEFT, 70], ["/roadmap/new", 30]],
  "/go/cv": [[LEFT, 80], ["/build", 20]],
  "/go/video": [[LEFT, 76], ["/build", 24]],
  portfolio: [[LEFT, 80], ["/", 20]],
  "/:other": [[LEFT, 80], ["/", 20]],
  "/build": [["/build/name", 100]],
  "/build/name": [[LEFT, 18], ["/build/heading", 82]],
  "/build/heading": [[LEFT, 7], ["/build/studying", 91], ["/build/name", 2]],
  "/build/studying": [[LEFT, 7], ["/build/work", 93]],
  "/build/work": [[LEFT, 38], ["/build/link", 60], ["/pricing", 2]],
  "/build/link": [[LEFT, 4], ["/build/account", 96]],
  "/build/account": [[LEFT, 100]],
};

export async function POST(req: NextRequest) {
  if (isSupabaseConfigured() || process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });
  getStore();
  const m = memorySnapshot()!;
  const ask = new URL(req.url).searchParams;
  const num = (k: string, or: number) => Math.min(5_000, Math.max(0, Number(ask.get(k) ?? or) || 0));
  if (ask.get("clear")) {
    m.events = m.events.filter((e) => e.name !== "page_view" && e.name !== "page_next" && e.name !== "landing_signup" && !e.userId?.startsWith(`dev-${PEOPLE}`));
    for (const [id, e] of m.exhbts) if (e.userId.startsWith(`dev-${PEOPLE}`)) m.exhbts.delete(id);
    for (const [id, s] of m.subscriptions) if (s.userId.startsWith(`dev-${PEOPLE}`)) m.subscriptions.delete(id);
    return NextResponse.json({ ok: true });
  }

  const at = (back: number) => new Date(Date.now() - back).toISOString();
  const project = (userId: string, back: number, live = false) => {
    const id = crypto.randomUUID();
    m.exhbts.set(id, { id, userId, doc: { title: "Made up", blocks: [] } as never, published: null, status: live ? "published" : "draft", slug: null, position: 0, confirmedAt: null, publishedAt: live ? at(back - 60_000) : null, updatedAt: at(back), createdAt: at(back), teamOf: null, hiddenOnPortfolio: false });
  };
  if (ask.get("waiting")) {
    const email = `${PEOPLE}${crypto.randomUUID().slice(0, 8)}@example.com`;
    m.events.push({ name: "build_done", userId: `dev-${email}`, at: at(3 * 86_400_000), props: { project: true } });
    project(`dev-${email}`, 3 * 86_400_000);
    return NextResponse.json({ ok: true, email });
  }

  let state = num("seed", 7) + 20_261_225;
  const random = () => (state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296) / 4_294_967_296;
  const pick = (of: [string, number][]) => {
    let r = random() * of.reduce((sum, [, w]) => sum + w, 0);
    return (of.find(([, w]) => (r -= w) < 0) ?? of[0]!)[0];
  };
  const people = num("people", 0);
  let emails = 0;
  for (let i = 0; i < num("visits", 900); i++) {
    const began = random() * 6 * 86_400_000 + 3_600_000;
    let page = pick(FIRST),
      from = "",
      step = 0;
    const site = pick(SITES);
    const landing = LANDINGS.find((l) => l.path === page)?.name;
    const via = random() < 0.05 ? "poster-leeds" : "";
    while (page && step < 30) {
      m.events.push({ name: "page_view", userId: null, at: at(began - step * 20_000), props: { path: page === "portfolio" ? "/" : page, referrer: step ? "" : site, is_portfolio: page === "portfolio", from, via: step ? "" : via, missing: page === "/:other" } });
      from = page;
      page = pick(NEXT[page] ?? [[LEFT, 1]]);
      step += 1;
    }
    // A roadmap's own account comes days later by its email, so here it is one in ten of those who started one.
    if (from === "/roadmap/new" && landing && emails < people && random() < 0.1) m.events.push({ name: "landing_signup", userId: null, at: hourOf(began), props: { page: landing } });
    if (from === "/build/account" && emails < people) {
      const id = `dev-${PEOPLE}${++emails}@example.com`;
      const when = began - step * 20_000;
      // Back by the link in our email, which says it is ours.
      for (const [path, before] of [["/build", "?"], ["/build/build", "/build"], ["/build/done", "/build/build"]]) m.events.push({ name: "page_view", userId: null, at: at(when - 60_000), props: { path, referrer: "", is_portfolio: false, from: before } });
      m.events.push({ name: "signup_completed", userId: id, at: at(when), props: {} }, { name: "build_done", userId: id, at: at(when - 60_000), props: { project: true } });
      if (landing && landing !== "start") m.events.push({ name: "landing_signup", userId: null, at: hourOf(when), props: { page: landing } });
      const paid = emails % 9 === 0;
      project(id, when - 60_000, paid && emails % 18 === 0);
      m.aiCalls.push({ userId: id, step: "exhbt_draft", model: "made-up", inputTokens: 9_000, outputTokens: 1_500, costUsd: 0.0068, at: at(when - 60_000) } as never);
      if (paid) await getStore().upsertSubscription({ userId: id, plan: emails % 27 === 0 ? "max" : "premium", status: "active", customerId: null, subscriptionId: `sub_board_${emails}`, renewsAt: null });
    }
  }
  return NextResponse.json({ ok: true, people: emails });
}
