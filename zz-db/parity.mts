import { step, people, say, sql, M, D, mem, name, norm, email, uid, methods, called, quiet, wait, EMOJI, NUL, LONE, CUT, same, bothThrow, diffs, ask, supabaseAdmin, setAdminForDevelopment, type Side } from "./kit.mts";
import { emptyDoc, text } from "../lib/exhbt/blocks";
import { openBankingDoc } from "../lib/exhbt/examples";
process.on("unhandledRejection", (e) => { say("UNHANDLED", String(e)); process.exitCode = 1; });
const NONE = "00000000-0000-4000-8000-000000000000", BAD = "not-an-id";
const H = (c: string) => c.repeat(64);
const input = (targetRole: string) => ({ targetRole, cvText: "", situation: "at_university", situationDetail: "", education: "BSc Physics, Leeds, 2027", skills: "Python" }) as never;
const out = (t: string) => ({ targetRole: t, summary: EMOJI, strengths: [], gaps: [], projects: [] }) as never;
const idea = (t: string, more = {}) => ({ title: t, brief: `Brief ${t}`, closesGaps: ["SQL", "Éxcel 🏆"], deliverable: "A page", weeks: 3, ...more });
const doc = (t: string, more = {}) => ({ ...emptyDoc(), title: t, ...more }) as any;
const tick = () => wait(4);
const both = async (f: (S: Side) => unknown) => { await f(M); await f(D); };
const section = async (n: string, f: () => Promise<void>) => { const at = Date.now(); try { await f(); } catch (e) { say(`SECTION BROKE ${n}`, String((e as Error)?.stack ?? e).slice(0, 380)); process.exitCode = 1; } console.log(`-- ${n} ${Date.now() - at}ms`); };
const ageRoadmap = (S: Side, id: string, h: number) => { if (S.n === "mem") mem().roadmaps.get(id)!.createdAt = new Date(Date.now() - h * 3.6e6).toISOString(); else sql(`update roadmaps set created_at = now() - interval '${h * 3600} seconds' where id='${id}'`); };
const ageEvent = (S: Side, tag: string, h: number) => { if (S.n === "mem") mem().events.filter((e) => e.props.tag === tag).forEach((e) => (e.at = new Date(Date.now() - h * 3.6e6).toISOString())); else sql(`update events set created_at = now() - interval '${h * 3600} seconds' where props->>'tag'='${tag}'`); };

await people("A", "B", "C", "R1", "R2", "R3", "ADM", "GONE", "TM", "BIG");

await section("roadmaps", async () => {
  await both(async (S) => {
    S.x.r1 = name(S, await S.s.createRoadmap({ email: null, input: input("Data analyst " + EMOJI), inputHash: "h1", ipHash: "ip1" }), "r1"); await tick();
    S.x.r2 = name(S, await S.s.createRoadmap({ email: S.e("a"), input: input("Nurse"), inputHash: "h1", ipHash: "ip1" }), "r2"); await tick();
    S.x.r3 = name(S, await S.s.createRoadmap({ email: S.e("a"), input: input("Vet"), inputHash: "h3", ipHash: "ip2" }), "r3");
  });
  await step("getRoadmap", "new, emoji", (S) => S.s.getRoadmap(S.x.r1).then((r) => { const { ipHash, marketingOptIn, ...x } = r as any; return x; }));
  await step("getRoadmap", "none", (S) => S.s.getRoadmap(NONE));
  await step("countRecentRoadmaps", "2", (S) => S.s.countRecentRoadmaps(S.e("a"), 24));
  await step("countRecentRoadmaps", "0 hours", (S) => S.s.countRecentRoadmaps(S.e("a"), 0));
  await step("countRecentRoadmaps", "other case", (S) => S.s.countRecentRoadmaps(S.e("a").toUpperCase(), 24));
  await step("countRecentRoadmaps", "nobody", (S) => S.s.countRecentRoadmaps("no@example.com", 24));
  await step("countRecentByIpHash", "2", (S) => S.s.countRecentByIpHash("ip1", 24));
  await both((S) => ageRoadmap(S, S.x.r2, 25));
  await step("countRecentRoadmaps", "one older than a day", (S) => S.s.countRecentRoadmaps(S.e("a"), 24));
  await step("countRecentByIpHash", "one older than a day", (S) => S.s.countRecentByIpHash("ip1", 24));
  await step("attachPendingEmail", "to one with none", async (S) => { await S.s.attachPendingEmail(S.x.r1, S.e("a")); return (await S.s.getRoadmap(S.x.r1))?.pendingEmail; });
  await step("attachPendingEmail", "to one with one", async (S) => { await S.s.attachPendingEmail(S.x.r2, S.e("b")); return (await S.s.getRoadmap(S.x.r2))?.pendingEmail; });
  await step("attachPendingEmail", "none", (S) => S.s.attachPendingEmail(NONE, "x@example.com"));
  await step("findCachedOutput", "none yet", (S) => S.s.findCachedOutput("h1"));
  await step("saveRoadmapOutput", "first, second", async (S) => [await S.s.saveRoadmapOutput(S.x.r1, out("one")), await S.s.saveRoadmapOutput(S.x.r1, out("two")), await S.s.saveRoadmapOutput(NONE, out("x")), (await S.s.getRoadmap(S.x.r1))?.output]);
  await step("saveRoadmapOutput", "ten at once", async (S) => (await Promise.all([..."0123456789"].map((c) => S.s.saveRoadmapOutput(S.x.r3, out(c))))).filter(Boolean).length);
  await step("findCachedOutput", "there", (S) => S.s.findCachedOutput("h1"));
  await step("markEmailSent", "twice, none", async (S) => [await S.s.markEmailSent(S.x.r1), await S.s.markEmailSent(S.x.r1), await S.s.markEmailSent(NONE)]);
  await step("markEmailSent", "ten at once", async (S) => (await Promise.all([..."0123456789"].map(() => S.s.markEmailSent(S.x.r3)))).filter(Boolean).length);
  await step("unlockRoadmap", "keeps the first email, linkedin null", async (S) => { await S.s.unlockRoadmap(S.x.r1, { email: "other@example.com", name: "Zoë 🏆", linkedin: null, marketingOptIn: true }); const { ipHash, marketingOptIn, ...r } = (await S.s.getRoadmap(S.x.r1)) as any; return r; });
  await step("unlockRoadmap", "100 characters, 200 linkedin", async (S) => { await S.s.unlockRoadmap(S.x.r3, { email: S.e("a"), name: "é".repeat(100), linkedin: "l".repeat(200), marketingOptIn: false }); return (await S.s.getRoadmap(S.x.r3))?.pendingName?.length; });
  await step("unlockRoadmap", "101 characters", async (S) => { await S.s.unlockRoadmap(S.x.r3, { email: S.e("a"), name: "n".repeat(101), linkedin: null, marketingOptIn: false }); return (await S.s.getRoadmap(S.x.r3))?.pendingName?.length; });
  await step("unlockRoadmap", "none", (S) => S.s.unlockRoadmap(NONE, { email: "q@example.com", name: "Q", linkedin: null, marketingOptIn: false }));
  await step("latestRoadmapFor", "before claim", (S) => S.s.latestRoadmapFor(S.u("A")));
  await step("claimPendingRoadmaps", "profile filled", async (S) => { await S.s.claimPendingRoadmaps(S.e("a"), S.u("A")); const p = await S.s.getPortfolioProfile(S.u("A")); return [p.name?.length, p.linkedin?.length, (await S.s.listRoadmapsFor(S.u("A"))).map((r) => r.id)]; });
  await step("claimPendingRoadmaps", "again, someone else, nobody's", async (S) => { await S.s.claimPendingRoadmaps(S.e("a"), S.u("B")); await S.s.claimPendingRoadmaps("nobody@example.com", S.u("B")); return S.s.listRoadmapsFor(S.u("B")); });
  await step("attachPendingEmail", "to an owned one", async (S) => { await S.s.attachPendingEmail(S.x.r1, S.e("b")); return (await S.s.getRoadmap(S.x.r1))?.pendingEmail; });
  await step("latestRoadmapFor", "newest of three", async (S) => (await S.s.latestRoadmapFor(S.u("A")))?.id);
  await step("listRoadmapsFor", "nobody", (S) => S.s.listRoadmapsFor(S.u("C")));
  await step("setMarketingOptIn", "on, off, nobody", async (S) => { await S.s.setMarketingOptIn(S.e("a"), true); await S.s.setMarketingOptIn(S.e("a"), false); await S.s.setMarketingOptIn("nobody@example.com", true); });
  say("setMarketingOptIn on the database:", sql(`select marketing_opt_in, marketing_opt_in_at is null from profiles where email='${email("a")}'`));
});

await section("ideas", async () => {
  await step("listProjectIdeas", "none", (S) => S.s.listProjectIdeas(S.x.r1));
  await step("seedProjectIdeas", "none given", async (S) => { await S.s.seedProjectIdeas(S.x.r1, []); return S.s.listProjectIdeas(S.x.r1); });
  await step("seedProjectIdeas", "four, keeps three", async (S) => { await S.s.seedProjectIdeas(S.x.r1, ["a", "b", "c", "d"].map((t) => idea(t))); return S.s.listProjectIdeas(S.x.r1); });
  await step("seedProjectIdeas", "again", async (S) => { await S.s.seedProjectIdeas(S.x.r1, [idea("z")]); return (await S.s.listProjectIdeas(S.x.r1)).map((i) => i.title); });
  await step("seedProjectIdeas", "two at once", async (S) => { await Promise.all([S.s.seedProjectIdeas(S.x.r3, ["a1", "b1", "c1"].map((t) => idea(t))), S.s.seedProjectIdeas(S.x.r3, ["a2", "b2", "c2"].map((t) => idea(t)))]); const l = (await S.s.listProjectIdeas(S.x.r3)).map((i) => i.title); return [l.length, new Set(l.map((t) => t[1])).size]; });
  await step("seedProjectIdeas", "one, then three more", async (S) => { await S.s.seedProjectIdeas(S.x.r2, [idea("only")]); await S.s.seedProjectIdeas(S.x.r2, ["p", "q", "s"].map((t) => idea(t))); return (await S.s.listProjectIdeas(S.x.r2)).map((i) => i.title); });
  await step("swapProjectIdea", "one, emoji", async (S) => { const l = await S.s.listProjectIdeas(S.x.r1); S.x.i = l.map((i) => i.id); const ok = await S.s.swapProjectIdea(S.x.r1, S.x.i[1], idea(EMOJI), 3); return [ok, await S.s.listProjectIdeas(S.x.r1), (await S.s.getRoadmap(S.x.r1))?.projectSwapsUsed]; });
  await step("swapProjectIdea", "an idea that isn't there", async (S) => [await S.s.swapProjectIdea(S.x.r1, NONE, idea("no"), 3), (await S.s.getRoadmap(S.x.r1))?.projectSwapsUsed]);
  await both(async (S) => { if (S.n === "mem") mem().roadmaps.get(S.x.r1)!.projectSwapsUsed = 1; else sql(`update roadmaps set project_swaps_used=1 where id='${S.x.r1}'`); });
  await step("swapProjectIdea", "ten at once, two left", async (S) => { const w = (await Promise.all([..."0123456789"].map((c) => S.s.swapProjectIdea(S.x.r1, S.x.i[0], idea(c), 3)))).filter(Boolean).length; const r = (await S.s.getRoadmap(S.x.r1))!; return { over: w > 2 || r.projectSwapsUsed > 3, counted: r.projectSwapsUsed === 1 + w }; });
  await step("swapProjectIdea", "to the limit, then no more", async (S) => { const got = []; for (let i = 0; i < 4; i++) await S.s.swapProjectIdea(S.x.r1, S.x.i[0], idea("s" + i), 3); got.push(await S.s.swapProjectIdea(S.x.r1, S.x.i[0], idea("over"), 3)); const r = (await S.s.getRoadmap(S.x.r1))!; return [got, r.projectSwapsUsed, r.planConfirmedAt]; });
  await step("confirmPlan", "keeps the first time", async (S) => { await S.s.confirmPlan(S.x.r2); const a = (await S.s.getRoadmap(S.x.r2))?.planConfirmedAt; await tick(); await S.s.confirmPlan(S.x.r2); return [a === (await S.s.getRoadmap(S.x.r2))?.planConfirmedAt, await S.s.swapProjectIdea(S.x.r2, NONE, idea("x"), 9)]; });
  const o = { staleMs: 60_000, maxAttempts: 3, retry: false };
  await step("claimIdeasRun", "none", (S) => S.s.claimIdeasRun(NONE, o));
  await step("claimIdeasRun", "ten at once", async (S) => (await Promise.all([..."0123456789"].map(() => S.s.claimIdeasRun(S.x.r3, o)))).sort());
  await step("failIdeasRun", "failed, retry, limit", async (S) => { await S.s.failIdeasRun(S.x.r3); const a = await S.s.claimIdeasRun(S.x.r3, o); const b = await S.s.claimIdeasRun(S.x.r3, { ...o, retry: true }); await S.s.failIdeasRun(S.x.r3); const c = await S.s.claimIdeasRun(S.x.r3, { ...o, retry: true }); const d = await S.s.claimIdeasRun(S.x.r3, { ...o, staleMs: 0, retry: true }); await S.s.failIdeasRun(NONE); return [a, b, c, d, (await S.s.getRoadmap(S.x.r3))?.ideasAttempts]; });
  await step("claimIdeasRun", "ten at once after a failure", async (S) => { await S.s.failIdeasRun(S.x.r3); return (await Promise.all([..."0123456789"].map(() => S.s.claimIdeasRun(S.x.r3, { ...o, maxAttempts: 9, retry: true })))).sort(); });
  await step("saveIdea", "saved, already, other roadmap", async (S) => { const w = (r: string | null, t: string) => S.s.saveIdea(S.u("A"), { roadmapId: r, targetRole: EMOJI, idea: idea(t) }); const g = [await w(S.x.r1, "one")]; await tick(); g.push(await w(S.x.r1, "one"), await w(S.x.r2, "one")); await tick(); g.push(await w(S.x.r1, "two")); return [g, await S.s.listSavedIdeas(S.u("A"))]; });
  await step("saveIdea", "no roadmap, twice", async (S) => [await S.s.saveIdea(S.u("B"), { roadmapId: null, targetRole: "x", idea: idea("n") }), await S.s.saveIdea(S.u("B"), { roadmapId: null, targetRole: "x", idea: idea("n") }), (await S.s.listSavedIdeas(S.u("B"))).length]);
  await step("saveIdea", "ten at once, the same", async (S) => [(await Promise.all([..."0123456789"].map(() => S.s.saveIdea(S.u("A"), { roadmapId: S.x.r3, targetRole: "x", idea: idea("same") })))).sort(), (await S.s.savedTitlesForRoadmap(S.u("A"), S.x.r3)).length]);
  await step("saveIdea", "long words are cut", async (S) => { await S.s.saveIdea(S.u("A"), { roadmapId: S.x.r3, targetRole: "t".repeat(400), idea: { title: "T".repeat(300), brief: "b".repeat(1200), closesGaps: [], deliverable: "d".repeat(400), weeks: 3 } }); const x = (await S.s.listSavedIdeas(S.u("A")))[0]!; return [x.title.length, x.brief.length, x.deliverable.length, x.targetRole.length]; });
  await step("getSavedIdea", "mine, theirs, none", async (S) => { const l = await S.s.listSavedIdeas(S.u("A")); S.x.sv = l.at(-1)!.id; return [(await S.s.getSavedIdea(S.x.sv, S.u("A")))?.title, await S.s.getSavedIdea(S.x.sv, S.u("B")), await S.s.getSavedIdea(NONE, S.u("A"))]; });
  await step("savedTitlesForRoadmap", "mine, theirs", async (S) => [(await S.s.savedTitlesForRoadmap(S.u("A"), S.x.r1)).sort(), await S.s.savedTitlesForRoadmap(S.u("B"), S.x.r1)]);
  await step("removeSavedIdea", "theirs, mine, again", async (S) => [await S.s.removeSavedIdea(S.x.sv, S.u("B")), await S.s.removeSavedIdea(S.x.sv, S.u("A")), await S.s.removeSavedIdea(S.x.sv, S.u("A"))]);
  await both(async (S) => { for (let i = 0; i < 199; i++) await S.s.saveIdea(S.u("C"), { roadmapId: S.x.r1, targetRole: "x", idea: idea("n" + i) }); });
  await step("saveIdea", "199, then ten at once, cap 200", async (S) => { const g = await Promise.all([..."0123456789"].map((c) => S.s.saveIdea(S.u("C"), { roadmapId: S.x.r1, targetRole: "x", idea: idea("late" + c) }))); return [g.filter((x) => x === "saved").length, (await S.s.listSavedIdeas(S.u("C"))).length]; });
  await step("saveIdea", "full, and one already there", async (S) => [await S.s.saveIdea(S.u("C"), { roadmapId: S.x.r1, targetRole: "x", idea: idea("more") }), await S.s.saveIdea(S.u("C"), { roadmapId: S.x.r1, targetRole: "x", idea: idea("n5") })]);
});

await section("events", async () => {
  await both(async (S) => { await S.s.logEvent("login_attempt", null, { ipHash: "e1", tag: "old1" }); await S.s.logEvent("login_attempt", null, { ipHash: "e1", tag: "new1" }); await S.s.logEvent("exhbt_rewritten", S.u("A"), { exhbtId: "x1", n: 1, tag: "t1", note: EMOJI }); await tick(); await S.s.logEvent("exhbt_rewritten", S.u("A"), { exhbtId: "x1", n: 2, tag: "t2", on: true }); await S.s.logEvent("exhbt_rewritten", S.u("A")); ageEvent(S, "old1", 49); });
  await step("countRecentEvents", "24h, 50h, 0h, none", async (S) => [await S.s.countRecentEvents("login_attempt", "e1", 24), await S.s.countRecentEvents("login_attempt", "e1", 50), await S.s.countRecentEvents("login_attempt", "e1", 0), await S.s.countRecentEvents("login_attempt", "zz", 24)]);
  await step("countRecentEventsForUser", "mine, theirs", async (S) => [await S.s.countRecentEventsForUser("exhbt_rewritten", S.u("A"), 24), await S.s.countRecentEventsForUser("exhbt_rewritten", S.u("B"), 24)]);
  await step("countEventsForExhbt", "x1, x2, theirs", async (S) => [await S.s.countEventsForExhbt("exhbt_rewritten", S.u("A"), "x1"), await S.s.countEventsForExhbt("exhbt_rewritten", S.u("A"), "x2"), await S.s.countEventsForExhbt("exhbt_rewritten", S.u("B"), "x1")]);
  await step("recentEventTimes", "three, oldest first", async (S) => { const t = await S.s.recentEventTimes("exhbt_rewritten", S.u("A"), 24); return [t.length, t.every((x, i) => !i || Date.parse(t[i - 1]!) <= Date.parse(x))]; });
  await step("recentEventTimes", "none", (S) => S.s.recentEventTimes("exhbt_rewritten", S.u("B"), 24));
  await step("latestEventWith", "newest", (S) => S.s.latestEventWith("exhbt_rewritten", S.u("A"), "exhbtId", "x1"));
  await step("latestEventWith", "a number, a boolean, missing, theirs", async (S) => [(await S.s.latestEventWith("exhbt_rewritten", S.u("A"), "n", "1"))?.props.tag, (await S.s.latestEventWith("exhbt_rewritten", S.u("A"), "on", "true"))?.props.tag, await S.s.latestEventWith("exhbt_rewritten", S.u("A"), "nope", "x"), await S.s.latestEventWith("exhbt_rewritten", S.u("B"), "exhbtId", "x1")]);
  await step("latestEventWith", "the word undefined", (S) => S.s.latestEventWith("exhbt_rewritten", S.u("A"), "nope", "undefined"));
  await step("latestEventWith", "a value with quotes, commas, brackets", async (S) => { const v = `a,"b".(c)*%&=é 🏆\\`; await S.s.logEvent("figure_added", S.u("A"), { v }); return S.s.latestEventWith("figure_added", S.u("A"), "v", v); });
  await step("claimEventOnce", "once, again, per value", async (S) => { const c = (p: any, per?: string) => S.s.claimEventOnce("plan_confirmation_emailed", S.u("A"), p, per).then((x) => typeof x); return [await c({ subscription: "s1" }, "subscription"), await c({ subscription: "s1" }, "subscription"), await c({ subscription: "s2" }, "subscription"), await S.s.claimEventOnce("first_publish_emailed", S.u("A")).then((x) => typeof x), await S.s.claimEventOnce("first_publish_emailed", S.u("A"), {}).then((x) => typeof x), await S.s.claimEventOnce("first_publish_emailed", S.u("B"), {}).then((x) => typeof x)]; });
  await step("returnEvent", "theirs, wrong, mine, no user", async (S) => { const t = await S.s.claimEventOnce("build_draft_held", S.u("A"), { buildId: "b" }, "buildId"); const n = () => S.s.countRecentEventsForUser("build_draft_held", S.u("A"), 1); const g = []; await S.s.returnEvent("build_draft_held", S.u("B"), t!); g.push(await n()); await S.s.returnEvent("build_draft_held", S.u("A"), "wrong"); g.push(await n()); await S.s.returnEvent("build_draft_held", S.u("A"), t!); g.push(await n()); await S.s.logEvent("draft_started", null, { ipHash: "c1", claim: "k1" }); await S.s.returnEvent("draft_started", null, "k1"); g.push(await S.s.countRecentEvents("draft_started", "c1", 1)); return g; });
  let none = 0, two = 0; const N = 25;
  for (let i = 0; i < N; i++) { const w = (await Promise.all([0, 1].map(() => D.s.claimEventOnce("build_saved_for_later", D.u("A"), { buildId: "race" + i }, "buildId")))).filter(Boolean).length; if (!w) none++; if (w > 1) two++; }
  say(`claimEventOnce, two at once, ${N} rounds on the database: nobody won ${none}, two won ${two}`);
  none = two = 0; for (let i = 0; i < 10; i++) { const w = (await Promise.all([..."01234567"].map(() => D.s.claimEventOnce("build_saved_for_later", D.u("A"), { buildId: "rush" + i }, "buildId")))).filter(Boolean).length; if (!w) none++; if (w > 1) two++; }
  say(`claimEventOnce, eight at once, 10 rounds: nobody won ${none}, two won ${two}`);
  say(`after a claim nobody won, rows left with no winner: ${sql(`select count(*) from (select props->>'buildId' from events where name='build_saved_for_later' group by 1 having count(*)>1) x`)}`);
  await step("claimEventOnce", "two at once", async (S) => (await Promise.all([0, 1].map(() => S.s.claimEventOnce("exhbt_published", S.u("B"), {})))).filter(Boolean).length);
  await step("logAICall", "every step the code names", async (S) => { for (const st of ["roadmap", "exhbt_draft", "exhbt_rewrite", "originality", "link_ranking", "project_ideas", "cv_read", "file_transcribe", "portfolio_intro", "figure_pick"] as const) await S.s.logAICall({ userId: st === "roadmap" ? null : S.u("A"), step: st, model: "m", inputTokens: 10, outputTokens: 5, costUsd: 0.0012345678 }); });
  await step("createLead", "ordinary, empty message", async (S) => { await S.s.createLead({ name: EMOJI, email: "l@example.com", institution: "Leeds", message: "" }); });
  await step("joinWaitlist", "each interest, twice, other source", async (S) => { for (const interest of ["premium", "max", "university"] as const) for (const source of ["a", "b"]) await S.s.joinWaitlist({ email: "w@example.com", interest, source }); });
  say("waitlist rows (want 3, all from a):", sql("select count(*), min(source), max(source) from waitlist where email='w@example.com'"));
});

await section("ip hashes", async () => {
  await both(async (S) => { await S.s.logEvent("login_attempt", S.u("B"), { ipHash: "sweep", tag: "sw1", keep: 1 }); await S.s.logEvent("login_attempt", null, { ipHash: null, tag: "sw2" }); ageEvent(S, "sw1", 49); ageEvent(S, "sw2", 49); });
  await step("clearOldIpHashes", "48h, then again", async (S) => [await S.s.clearOldIpHashes(48), await S.s.clearOldIpHashes(48), (await S.s.latestEventWith("login_attempt", S.u("B"), "tag", "sw1"))?.props]);
  await both((S) => ageRoadmap(S, S.x.r2, 60));
  await step("clearOldIpHashes", "a roadmap", async (S) => [(await S.s.clearOldIpHashes(48)).roadmaps, await S.s.countRecentByIpHash("ip1", 100)]);
});

await section("names", async () => {
  await step("getPortfolioProfile", "nobody", (S) => S.s.getPortfolioProfile(NONE));
  await step("getOwnPortfolioProfile", "new", (S) => S.s.getOwnPortfolioProfile(S.u("B")));
  await step("claimFirstUsername", "ok, again, another, theirs", async (S) => [await S.s.claimFirstUsername(S.u("B"), "bee"), await S.s.claimFirstUsername(S.u("B"), "bee"), await S.s.claimFirstUsername(S.u("B"), "bee-two"), await S.s.claimFirstUsername(S.u("C"), "bee")]);
  await step("claimUsername", "first, again, change, theirs", async (S) => [await S.s.claimUsername(S.u("A"), "ada"), await S.s.claimUsername(S.u("A"), "ada"), await S.s.claimUsername(S.u("A"), "ada-two"), await S.s.claimUsername(S.u("A"), "bee")]);
  await step("lookupUsername", "now, old, none, case", async (S) => [await S.s.lookupUsername("ada-two"), await S.s.lookupUsername("ada"), await S.s.lookupUsername("nobody"), await S.s.lookupUsername("ADA-TWO")]);
  await step("loginEmailForUsername", "now, old, none", async (S) => [await S.s.loginEmailForUsername("ada-two"), await S.s.loginEmailForUsername("ada"), await S.s.loginEmailForUsername("nobody")]);
  await step("claimFirstUsername", "a name that redirects to someone else", (S) => S.s.claimFirstUsername(S.u("C"), "ada"));
  await step("claimUsername", "a name that redirects to someone else", (S) => S.s.claimUsername(S.u("C"), "ada"));
  await step("claimUsername", "back to the old one", async (S) => [await S.s.claimUsername(S.u("A"), "ada"), await S.s.lookupUsername("ada-two"), await S.s.lookupUsername("ada")]);
  await both((S) => { if (S.n === "mem") mem().usernameRedirects.get("ada-two")!.expiresAt = Date.now() - 1; else sql("update username_redirects set expires_at = now() - interval '1 second' where old_username='ada-two'"); });
  await step("claimFirstUsername", "a name whose redirect has run out", async (S) => [await S.s.lookupUsername("ada-two"), await S.s.claimFirstUsername(S.u("C"), "ada-two"), await S.s.lookupUsername("ada-two"), await S.s.loginEmailForUsername("ada-two")]);
  await step("claimUsername", "3 and 30 characters", async (S) => [await S.s.claimUsername(S.u("R1"), "abc"), await S.s.claimUsername(S.u("R1"), "a" + "b".repeat(29))]);
  for (const n of ["ab", "a".repeat(31), "Ada", "a_b", "-abc", "abc-", "", "é-name"]) await step("claimUsername", `a name the database refuses: ${JSON.stringify(n)}`, (S) => S.s.claimUsername(S.u("R1"), n));
  await step("claimFirstUsername", "a name the database refuses", (S) => S.s.claimFirstUsername(S.u("R2"), "ab"));
  await step("claimFirstUsername", "one person, ten names at once", async (S) => { const g = await Promise.all([..."0123456789"].map((c) => S.s.claimFirstUsername(S.u("R3"), "many-" + c))); return [g.filter((x) => x === "ok").length, g.filter((x) => x === "has-one").length]; });
  const ks = [..."0123456789"].map((c) => "N" + c); await people(...ks);
  await step("claimFirstUsername", "ten people, one name at once", async (S) => (await Promise.all(ks.map((k) => S.s.claimFirstUsername(S.u(k), "the-one")))).sort());
  await step("claimUsername", "ten people, one name at once", async (S) => (await Promise.all(ks.map((k) => S.s.claimUsername(S.u(k), "the-two")))).sort());
  await step("claimUsername", "one person, ten names at once", async (S) => { const g = await Promise.all([..."0123456789"].map((c) => S.s.claimUsername(S.u("N1"), "lots-" + c))); const p = await S.s.getPortfolioProfile(S.u("N1")); return [g.filter((x) => x === "ok").length, Boolean(p.username?.startsWith("lots-"))]; });
  await step("claimUsername", "a name let go goes to one of ten", async (S) => { await S.s.claimUsername(S.u("A"), "ada-three"); if (S.n === "mem") mem().usernameRedirects.get("ada")!.expiresAt = 1; else sql("update username_redirects set expires_at = now() - interval '1 day' where old_username='ada'"); return (await Promise.all(ks.map((k) => S.s.claimUsername(S.u(k), "ada")))).sort(); });
  await step("claimUsername", "claim and first claim at once, two people", async (S) => { const g = await Promise.all([S.s.claimUsername(S.u("TM"), "both-ways"), S.s.claimFirstUsername(S.u("R2"), "both-ways")]); return g.filter((x) => x === "ok").length; });
  // Someone takes a name while its owner moves off it: the redirect must still protect it.
  await step("claimFirstUsername", "an old name of mine", async (S) => { await S.s.claimUsername(S.u("BIG"), "big-one"); await S.s.claimUsername(S.u("BIG"), "big-two"); if (S.n === "mem") (mem().profiles.get(S.u("BIG")) as any).username = null; else sql(`update profiles set username=null where id='${S.u("BIG")}'`); return [await S.s.claimFirstUsername(S.u("BIG"), "big-one"), await S.s.lookupUsername("big-one")]; });
});

await section("profile", async () => {
  await step("updatePortfolioProfile", "everything, at its limit", async (S) => { await S.s.updatePortfolioProfile(S.u("B"), { name: "é".repeat(200), headline: "h".repeat(120), bio: "🏆".repeat(350), location: "l".repeat(80), lookingFor: "k".repeat(160), linkedin: "i".repeat(200), github: "g".repeat(200), website: "w".repeat(200), contactEmail: "c".repeat(120), hideFromSearch: true, themeId: "t".repeat(40), photoFileId: null }); return S.s.getPortfolioProfile(S.u("B")); });
  await step("updatePortfolioProfile", "some, undefined left, null cleared, none", async (S) => { await S.s.updatePortfolioProfile(S.u("B"), { name: undefined, bio: EMOJI, headline: null }); await S.s.updatePortfolioProfile(S.u("B"), {}); const p = await S.s.getPortfolioProfile(S.u("B")); return [p.name?.length, p.bio, p.headline]; });
  for (const [f, n] of [["headline", 121], ["bio", 701], ["location", 81], ["lookingFor", 161], ["linkedin", 201], ["github", 201], ["website", 201], ["contactEmail", 121], ["themeId", 41]] as const) await step("updatePortfolioProfile", `${f} one over (${n})`, (S) => S.s.updatePortfolioProfile(S.u("B"), { [f]: "x".repeat(n) }));
  await step("updatePortfolioProfile", "a photo that isn't a file", async (S) => { await S.s.updatePortfolioProfile(S.u("B"), { photoFileId: NONE }); return (await S.s.getPortfolioProfile(S.u("B"))).photoFileId === NONE; });
  await step("updatePortfolioProfile", "nobody's", async (S) => { await S.s.updatePortfolioProfile(NONE, { name: "Ghost" }); return (await S.s.getPortfolioProfile(NONE)).name; });
});

const good = openBankingDoc as any;
await section("exhbts", async () => {
  await step("listExhbts", "none", (S) => S.s.listExhbts(S.u("A")));
  await both(async (S) => { S.x.f1 = crypto.randomUUID(); name(S, S.x.f1, "f1"); S.x.f2 = crypto.randomUUID(); name(S, S.x.f2, "f2"); S.x.fb = crypto.randomUUID(); name(S, S.x.fb, "fb");
    for (const [id, u, k] of [[S.x.f1, "A", "image"], [S.x.f2, "A", "source"], [S.x.fb, "B", "image"]] as const) { await S.s.createFile({ id, userId: S.u(u), bucket: k === "source" ? "sources" : "evidence", path: `${u}/${id}/p.png`, mime: "image/png", bytes: 100, kind: k }); await tick(); } });
  await step("getFile", "there, none", async (S) => [await S.s.getFile(S.x.f1), await S.s.getFile(NONE)]);
  await step("ownedFileIds", "mine, theirs, none, not an id", (S) => S.s.ownedFileIds(S.u("A"), [S.x.f1, S.x.fb, NONE, BAD]));
  const img = (id: string, n: string) => ({ id: n, kind: "image", fileId: id, alt: "a", caption: "c" });
  await step("createExhbt", "drops files that aren't theirs", async (S) => { S.x.e1 = name(S, await S.s.createExhbt(S.u("A"), doc(EMOJI, { sections: [img(S.x.f1, "i1"), img(S.x.fb, "i2"), img(BAD, "i3")], evidence: { kind: "file", fileId: S.x.fb, label: "x" } })), "e1"); return S.s.getExhbt(S.x.e1); });
  await both(async (S) => { S.x.e2 = name(S, await S.s.createExhbt(S.u("A"), good), "e2"); S.x.e3 = name(S, await S.s.createExhbt(S.u("A"), doc("three")), "e3"); S.x.eb = name(S, await S.s.createExhbt(S.u("B"), good), "eb"); });
  await step("listExhbts", "order and positions", async (S) => (await S.s.listExhbts(S.u("A"))).map((e) => [e.id, e.position, e.status]));
  await step("createExhbt", "a team project that isn't there", (S) => S.s.createExhbt(S.u("A"), doc("t"), { teamOf: NONE }));
  await step("createExhbt", "80 and 81 characters, plain", async (S) => { const id = await S.s.createExhbt(S.u("TM"), doc("x".repeat(81))); return (await S.s.getExhbt(id))?.doc.title.length; });
  await step("saveExhbtDraft", "mine, theirs, none, files checked", async (S) => [await S.s.saveExhbtDraft(S.x.e1, S.u("A"), doc("saved", { sections: [img(S.x.fb, "i2")] })), await S.s.saveExhbtDraft(S.x.e1, S.u("B"), doc("stolen")), await S.s.saveExhbtDraft(NONE, S.u("A"), doc("x")), (await S.s.getExhbt(S.x.e1))?.doc]);
  await step("saveExhbtDraft", "numbers, nesting, undefined, big", async (S) => { const d = doc("n", { unverified: ["1.0", "2e3"], x: { a: undefined, b: [1.5, -0, 1e21, 0.1] }, gap: text("w ".repeat(20000)) }); await S.s.saveExhbtDraft(S.x.e3, S.u("A"), d); const r = (await S.s.getExhbt(S.x.e3))!.doc as any; return [r.unverified, r.x, r.gap[0].t.length]; });
  await step("publishExhbt", "unfinished, theirs, none", async (S) => [await S.s.publishExhbt(S.x.e1, S.u("A"), "one"), await S.s.publishExhbt(S.x.e2, S.u("B"), "two"), await S.s.publishExhbt(NONE, S.u("A"), "x")]);
  await step("publishExhbt", "finished", async (S) => [await S.s.publishExhbt(S.x.e2, S.u("A"), "two"), await S.s.getExhbt(S.x.e2)]);
  await step("publishExhbt", "again, then draft edits stay off the live copy", async (S) => { await S.s.publishExhbt(S.x.e2, S.u("A"), "two"); await S.s.saveExhbtDraft(S.x.e2, S.u("A"), { ...good, title: "Edited" }); const e = (await S.s.getExhbt(S.x.e2))!; return [e.doc.title, e.published?.title === good.title, e.status]; });
  await step("publishExhbt", "one address for two of a person's", async (S) => { const r = await S.s.publishExhbt(S.x.e1, S.u("A"), "two", { unchecked: true }); return [r, (await S.s.listExhbts(S.u("A"))).filter((e) => e.slug === "two").length]; });
  await step("publishExhbt", "the same address for someone else", (S) => S.s.publishExhbt(S.x.eb, S.u("B"), "two"));
  await step("unpublishExhbt", "theirs, mine, none", async (S) => [await S.s.unpublishExhbt(S.x.e2, S.u("B")), await S.s.unpublishExhbt(S.x.e2, S.u("A")), await S.s.unpublishExhbt(NONE, S.u("A")), await S.s.getExhbt(S.x.e2)]);
  await step("reorderExhbts", "mine, with someone else's and none in the list", async (S) => { await S.s.reorderExhbts(S.u("A"), [S.x.e3, S.x.eb, NONE, S.x.e1, S.x.e2]); return [(await S.s.listExhbts(S.u("A"))).map((e) => [e.id, e.position]), (await S.s.getExhbt(S.x.eb))?.position]; });
  const layout = { v: 1, slots: ["p", "about", "p", "quote"], tiles: { about: { text: EMOJI.replace(/\s+/g, " ") }, quote: { text: "Good", name: "N", role: "R" } }, header: { skills: false, linkedin: true }, aim: "Data analyst 🏆" } as any;
  await step("savePortfolioLayout", "layout, featured, hidden, order", async (S) => { await S.s.savePortfolioLayout(S.u("A"), { layout, featuredExhbtId: S.x.e2, hiddenIds: [S.x.e1, S.x.eb], order: [S.x.e2, S.x.e1, S.x.e3] }); return [await S.s.getOwnPortfolioProfile(S.u("A")), await S.s.getPortfolioProfile(S.u("A")), (await S.s.listExhbts(S.u("A"))).map((e) => [e.id, e.hiddenOnPortfolio]), (await S.s.getExhbt(S.x.eb))?.hiddenOnPortfolio]; });
  await step("savePortfolioLayout", "unhide one, then all", async (S) => { const go = async (h: string[]) => { await S.s.savePortfolioLayout(S.u("A"), { layout, featuredExhbtId: null, hiddenIds: h, order: [] }); return (await S.s.listExhbts(S.u("A"))).map((e) => e.hiddenOnPortfolio); }; return [await go([S.x.e3]), await go([])]; });
  await step("savePortfolioLayout", "a featured one that has gone", async (S) => { await S.s.savePortfolioLayout(S.u("A"), { layout, featuredExhbtId: NONE, hiddenIds: [], order: [] }); return (await S.s.getPortfolioProfile(S.u("A"))).featuredExhbtId === NONE; });
  // Old rows, written before today's shape.
  await both((S) => { S.x.old = name(S, crypto.randomUUID(), "old"); S.x.old2 = name(S, crypto.randomUUID(), "old2");
    const old = { v: 1, title: "Old one", outcome: "It worked", gap: [{ t: "why" }], flow: [{ step: "a" }] };
    if (S.n === "mem") { const now = new Date().toISOString(); for (const [id, d] of [[S.x.old, {}], [S.x.old2, old]] as const) mem().exhbts.set(id, { id, userId: S.u("R1"), doc: d as any, published: id === S.x.old2 ? (old as any) : null, status: "draft", slug: null, position: id === S.x.old ? 0 : 1, confirmedAt: null, publishedAt: null, updatedAt: now, createdAt: now } as any); }
    else sql(`insert into exhbts (id,user_id,title) values ('${S.x.old}','${S.u("R1")}',''); insert into exhbts (id,user_id,title,blocks,published_blocks,position) values ('${S.x.old2}','${S.u("R1")}','Old one','${JSON.stringify(old)}','${JSON.stringify(old)}',1); update profiles set portfolio_layout='{"slots":"no","tiles":[1]}' where id='${S.u("R1")}'`); });
  await step("getExhbt", "a row with an empty doc", (S) => S.s.getExhbt(S.x.old));
  await step("listExhbts", "old rows", (S) => S.s.listExhbts(S.u("R1")));
  await step("publishExhbt", "old rows", async (S) => [await S.s.publishExhbt(S.x.old, S.u("R1"), "o1"), await S.s.publishExhbt(S.x.old, S.u("R1"), "o1", { unchecked: true }), (await S.s.getExhbt(S.x.old))?.published]);
  say("a layout that is damaged reads as", (await D.s.getPortfolioProfile(D.u("R1"))).layout);
});

await section("order when two are made at once", async () => {
  await step("createExhbt", "eight at once: positions", async (S) => { S.x.many = await Promise.all([..."01234567"].map((c) => S.s.createExhbt(S.u("BIG"), doc("m" + c)))); return (await S.s.listExhbts(S.u("BIG"))).map((e) => e.position); });
  await step("listExhbts", "does saving one change the order?", async (S) => { const before = (await S.s.listExhbts(S.u("BIG"))).map((e) => e.id); let moved = 0; for (const id of before) { await S.s.saveExhbtDraft(id, S.u("BIG"), doc("edited")); const now = (await S.s.listExhbts(S.u("BIG"))).map((e) => e.id); if (now.join() !== before.join()) moved++; } return { savesAfterWhichTheOrderHadChanged: moved }; });
});

await section("files", async () => {
  await step("attachFiles", "none given, theirs, mine, again", async (S) => [await S.s.attachFiles(S.u("A"), S.x.e1, []), await S.s.attachFiles(S.u("A"), S.x.e1, [S.x.fb, NONE]), await S.s.attachFiles(S.u("A"), S.x.e1, [S.x.f1]), await S.s.attachFiles(S.u("A"), S.x.e2, [S.x.f1])]);
  await step("attachFiles", "the same id twice in one call", (S) => S.s.attachFiles(S.u("B"), S.x.eb, [S.x.fb, S.x.fb]));
  await step("attachFiles", "ten at once, two projects", async (S) => { const g = await Promise.all([..."0123456789"].map((_, i) => S.s.attachFiles(S.u("A"), i % 2 ? S.x.e1 : S.x.e2, [S.x.f2]))); return [g.reduce((a, b) => a + b, 0), (await S.s.listFiles(S.u("A"), S.x.e1)).length + (await S.s.listFiles(S.u("A"), S.x.e2)).length]; });
  await step("attachFiles", "to a project that isn't there", async (S) => { const id = crypto.randomUUID(); await S.s.createFile({ id, userId: S.u("C"), bucket: "sources", path: "c/" + id, mime: "m", bytes: 1, kind: "source" }); return S.s.attachFiles(S.u("C"), NONE, [id]); });
  await step("attachFiles", "to someone else's project", async (S) => { const id = crypto.randomUUID(); await S.s.createFile({ id, userId: S.u("C"), bucket: "sources", path: "c/" + id, mime: "m", bytes: 1, kind: "source" }); return S.s.attachFiles(S.u("C"), S.x.e1, [id]); });
  await step("listFiles", "all, one project, none", async (S) => [await S.s.listFiles(S.u("A")), (await S.s.listFiles(S.u("B"), S.x.eb)).length, await S.s.listFiles(S.u("R3"))]);
  await step("storageBytesUsed", "some, none", async (S) => [await S.s.storageBytesUsed(S.u("A")), await S.s.storageBytesUsed(S.u("R3"))]);
  await step("createFile", "the same id twice", async (S) => { await S.s.createFile({ id: S.x.f1, userId: S.u("B"), bucket: "evidence", path: "z", mime: "m", bytes: 1, kind: "image" }); return (await S.s.getFile(S.x.f1))?.userId; });
  await step("createFile", "the same path twice", async (S) => { for (let i = 0; i < 2; i++) await S.s.createFile({ id: crypto.randomUUID(), userId: S.u("C"), bucket: "evidence", path: "same", mime: "m", bytes: 1, kind: "image" }); });
  await step("createFile", "0 bytes", (S) => S.s.createFile({ id: crypto.randomUUID(), userId: S.u("C"), bucket: "evidence", path: "zero", mime: "m", bytes: 0, kind: "image" }));
  await step("createFile", "every kind and bucket, 20 MB", async (S) => { for (const kind of ["source", "evidence", "image", "photo"] as const) await S.s.createFile({ id: crypto.randomUUID(), userId: S.u("TM"), bucket: kind === "source" ? "sources" : "evidence", path: `tm/${kind}`, mime: "m", bytes: 20971520, kind, sha256: null }); return (await S.s.listFiles(S.u("TM"))).map((f) => f.kind); });
  await step("setFileHash", "mine, theirs", async (S) => { await S.s.setFileHash(S.x.f1, S.u("B"), H("b")); const a = (await S.s.getFile(S.x.f1))?.sha256; await S.s.setFileHash(S.x.f1, S.u("A"), H("a")); return [a, (await S.s.getFile(S.x.f1))?.sha256]; });
  await step("setFileHash", "not a hash", (S) => S.s.setFileHash(S.x.f1, S.u("A"), "ABC"));
  await step("findFilesByHash", "others', mine, none", async (S) => { await S.s.setFileHash(S.x.f1, S.u("A"), H("a")); return [await S.s.findFilesByHash(H("a"), S.u("B")), await S.s.findFilesByHash(H("a"), S.u("A")), await S.s.findFilesByHash(H("0"), S.u("B"))]; });
  await step("deleteFile", "theirs, mine, again", async (S) => [await S.s.deleteFile(S.x.fb, S.u("A")), (await S.s.deleteFile(S.x.f2, S.u("A")))?.id, await S.s.deleteFile(S.x.f2, S.u("A"))]);
  // More rows than PostgREST gives in one answer.
  for (let i = 0; i < 1100; i++) mem().files.set("big" + i, { id: "big" + i, userId: M.u("BIG"), bucket: "sources", path: "p" + i, mime: "m", bytes: 1000, kind: "source" } as any);
  sql(`insert into exhbt_files (user_id,bucket,path,mime,bytes,kind) select '${D.u("BIG")}','sources','big/'||g,'m',1000,'source' from generate_series(1,1100) g`);
  await step("storageBytesUsed", "1,100 files of 1,000 bytes", (S) => S.s.storageBytesUsed(S.u("BIG")));
  await step("listFiles", "1,100 files", async (S) => (await S.s.listFiles(S.u("BIG"))).length);
});

await section("job links", async () => {
  const link = (S: Side, more = {}) => ({ userId: S.u("A"), company: "Lloyds 🏆", roleTitle: "Analyst", slug: "lloyds", slugStyle: "clean" as const, intro: EMOJI, picks: [{ exhbtId: S.x.e1, reason: "Fits" }, { exhbtId: S.x.e2, reason: "" }], listingText: "text", listingUrl: null, ...more });
  await step("createJobLink", "and read", async (S) => { S.x.l1 = name(S, await S.s.createJobLink(link(S)), "l1"); return S.s.getJobLink(S.x.l1); });
  await step("createJobLink", "an address already used", async (S) => { await S.s.createJobLink(link(S)); return (await S.s.listJobLinks(S.u("A"))).length; });
  await both(async (S) => { await tick(); S.x.l2 = name(S, await S.s.createJobLink(link(S, { slug: "second-x7k2", slugStyle: "suffix", picks: [] })), "l2"); });
  await step("listJobLinks", "newest first; none", async (S) => [(await S.s.listJobLinks(S.u("A"))).filter((l) => l.id === S.x.l1 || l.id === S.x.l2).map((l) => l.id), await S.s.listJobLinks(S.u("B"))]);
  await step("getJobLinkBySlug", "mine, theirs, none", async (S) => [(await S.s.getJobLinkBySlug(S.u("A"), "second-x7k2"))?.id, await S.s.getJobLinkBySlug(S.u("B"), "lloyds"), await S.s.getJobLinkBySlug(S.u("A"), "none")]);
  await step("updateJobLink", "picks out keep their reasons, back in", async (S) => { const g = [await S.s.updateJobLink(S.x.l1, S.u("A"), { picks: [{ exhbtId: S.x.e2, reason: "New" }] })]; const a = await S.s.getJobLink(S.x.l1); g.push(await S.s.updateJobLink(S.x.l1, S.u("A"), { intro: "Hi", picks: undefined })); return [g, a?.picks, a?.reasons, await S.s.getJobLink(S.x.l1)]; });
  await step("updateJobLink", "theirs, none, status, address", async (S) => [await S.s.updateJobLink(S.x.l1, S.u("B"), { intro: "x" }), await S.s.updateJobLink(NONE, S.u("A"), { intro: "x" }), await S.s.updateJobLink(S.x.l2, S.u("A"), { status: "off", slug: "new", slugStyle: "clean", listingText: null, listingUrl: "https://x.example" }), await S.s.getJobLink(S.x.l2)]);
  await step("updateJobLink", "long words", async (S) => { await S.s.updateJobLink(S.x.l2, S.u("A"), { company: "c".repeat(130), roleTitle: "r".repeat(130), intro: "i".repeat(410) }); const l = (await S.s.getJobLink(S.x.l2))!; return [l.company.length, l.roleTitle.length, l.intro.length]; });
  await step("updateJobLink", "five picks", (S) => S.s.updateJobLink(S.x.l2, S.u("A"), { picks: [1, 2, 3, 4, 5].map((n) => ({ exhbtId: NONE.replace("8000", "800" + n), reason: "" })) }));
  await step("updateJobLink", "a pick changed and an intro changed at once", async (S) => { await Promise.all([S.s.updateJobLink(S.x.l1, S.u("A"), { intro: "both" }), S.s.updateJobLink(S.x.l1, S.u("A"), { picks: [{ exhbtId: S.x.e1, reason: "At once" }] })]); const l = (await S.s.getJobLink(S.x.l1))!; return [l.intro === "both", l.picks[0]?.reason === "At once"]; });
  await step("countActiveJobLinks", "some off", async (S) => (await S.s.countActiveJobLinks(S.u("B"))) + (await S.s.listJobLinks(S.u("A"))).filter((l) => l.status === "live").length - (await S.s.countActiveJobLinks(S.u("A"))));
  await step("incrementJobLinkViews", "twenty at once, off, none", async (S) => { await Promise.all(Array.from({ length: 20 }, () => S.s.incrementJobLinkViews(S.x.l1))); await S.s.incrementJobLinkViews(S.x.l2); await S.s.incrementJobLinkViews(NONE); return [(await S.s.getJobLink(S.x.l1))?.viewCount, (await S.s.getJobLink(S.x.l2))?.viewCount]; });
  await both((S) => { S.x.l3 = name(S, crypto.randomUUID(), "l3"); if (S.n === "db") sql(`insert into curated_links (id,user_id,name) values ('${S.x.l3}','${S.u("B")}','old')`); });
  say("a job link row with only what the first table had:", norm(await D.s.getJobLink(D.x.l3), D));
  await step("deleteJobLink", "theirs, mine, again", async (S) => [await S.s.deleteJobLink(S.x.l2, S.u("B")), await S.s.deleteJobLink(S.x.l2, S.u("A")), await S.s.deleteJobLink(S.x.l2, S.u("A"))]);
});

await section("teams", async () => {
  const inv = (S: Side, k: string, more = {}) => ({ id: (S.x[k] = name(S, crypto.randomUUID(), k)), exhbtId: S.x.e1, email: "Mate@Example.com", role: "Design 🏆", tokenHash: H(k.at(-1)!), expiresAt: new Date(Date.now() + 9e8).toISOString(), ...more });
  await step("createInvite", "and read", async (S) => { await S.s.createInvite(inv(S, "inv1")); return [await S.s.getInvite(S.x.inv1), await S.s.getInvite(NONE)]; });
  await step("createInvite", "the same address again while open", (S) => S.s.createInvite(inv(S, "inv2")));
  await both(async (S) => { await tick(); await S.s.createInvite(inv(S, "inv3", { email: S.e("tm"), expiresAt: new Date(Date.now() - 9e8).toISOString() })); });
  await step("listInvites", "open, newest first, expired too", async (S) => (await S.s.listInvites(S.x.e1)).filter((i) => i.id !== S.x.inv2).map((i) => i.id));
  await step("renewInvite", "wrong project, ok, none", async (S) => { const t = new Date(Date.now() + 9e8).toISOString(); return [await S.s.renewInvite(S.x.inv3, S.x.e2, H("d"), t), await S.s.renewInvite(S.x.inv3, S.x.e1, H("d"), t), await S.s.renewInvite(NONE, S.x.e1, H("e"), t), (await S.s.getInvite(S.x.inv3))?.tokenHash]; });
  await step("cancelInvite", "wrong project, ok, again, then renew", async (S) => [await S.s.cancelInvite(S.x.inv1, S.x.e2), await S.s.cancelInvite(S.x.inv1, S.x.e1), await S.s.cancelInvite(S.x.inv1, S.x.e1), await S.s.renewInvite(S.x.inv1, S.x.e1, H("f"), new Date().toISOString()), await S.s.markInviteAccepted(S.x.inv1)]);
  await step("markInviteAccepted", "ten at once, then cancel", async (S) => [(await Promise.all([..."0123456789"].map(() => S.s.markInviteAccepted(S.x.inv3)))).filter(Boolean).length, await S.s.cancelInvite(S.x.inv3, S.x.e1), await S.s.markInviteAccepted(NONE)]);
  await step("addMember", "ten at once, again", async (S) => { const m = { exhbtId: S.x.e1, userId: S.u("TM"), role: "r".repeat(60) }; const g = (await Promise.all([..."0123456789"].map(() => S.s.addMember(m)))).sort(); await tick(); g.push(await S.s.addMember({ exhbtId: S.x.e1, userId: S.u("C"), role: "" }), await S.s.addMember({ ...m, role: "other" })); return [g, await S.s.listMembers(S.x.e1), await S.s.listMembers(NONE)]; });
  await step("listMembershipsFor", "some, none", async (S) => { await tick(); await S.s.addMember({ exhbtId: S.x.eb, userId: S.u("TM"), role: "x" }); return [await S.s.listMembershipsFor(S.u("TM")), await S.s.listMembershipsFor(S.u("A"))]; });
  await step("addMember", "a project that isn't there", (S) => S.s.addMember({ exhbtId: NONE, userId: S.u("TM"), role: "" }));
  await step("listTeamVersions", "two, oldest first; none", async (S) => { S.x.tv = name(S, await S.s.createExhbt(S.u("TM"), doc("mine"), { teamOf: S.x.e1 }), "tv"); await tick(); S.x.tv2 = name(S, await S.s.createExhbt(S.u("C"), doc("theirs"), { teamOf: S.x.e1 }), "tv2"); await S.s.saveExhbtDraft(S.x.tv, S.u("TM"), doc("later")); return [(await S.s.listTeamVersions(S.x.e1)).map((e) => [e.id, e.teamOf]), await S.s.listTeamVersions(S.x.e3)]; });
  await step("removeMember", "clears their version's link only", async (S) => [await S.s.removeMember(S.x.e1, S.u("TM")), await S.s.removeMember(S.x.e1, S.u("TM")), (await S.s.getExhbt(S.x.tv))?.teamOf, (await S.s.getExhbt(S.x.tv2))?.teamOf]);
  await step("emailFor", "someone, nobody", async (S) => [await S.s.emailFor(S.u("A")), await S.s.emailFor(NONE)]);
  const match = (S: Side, more = {}) => ({ sha256: H("a"), uploaderId: S.u("B"), uploaderFileId: S.x.fb, ownerId: S.u("A"), ownerFileId: S.x.f1, ownerExhbtId: S.x.e1, outcome: "shown" as const, ...more });
  await step("createDuplicateMatch", "and read", async (S) => { S.x.m1 = name(S, await S.s.createDuplicateMatch(match(S)), "m1"); return [await S.s.getDuplicateMatch(S.x.m1), await S.s.getDuplicateMatch(NONE)]; });
  await step("latestDuplicateMatch", "newest of two, none", async (S) => { await tick(); S.x.m2 = name(S, await S.s.createDuplicateMatch(match(S, { outcome: "repeat", uploaderFileId: null })), "m2"); return [(await S.s.latestDuplicateMatch(S.u("B"), S.x.e1))?.id, await S.s.latestDuplicateMatch(S.u("A"), S.x.e1)]; });
  await step("updateDuplicateMatch", "ten at once, wrong from, role cut", async (S) => [(await Promise.all([..."0123456789"].map(() => S.s.updateDuplicateMatch(S.x.m1, "shown", "asked", "z".repeat(50))))).filter(Boolean).length, await S.s.updateDuplicateMatch(S.x.m1, "shown", "mine"), await S.s.getDuplicateMatch(S.x.m1)]);
  await step("listJoinRequests", "mine, one project, theirs; oldest first", async (S) => { S.x.m3 = name(S, await S.s.createDuplicateMatch(match(S, { uploaderId: S.u("C"), uploaderFileId: null, outcome: "shown" })), "m3"); S.x.m4 = name(S, await S.s.createDuplicateMatch(match(S, { uploaderId: S.u("R1"), uploaderFileId: null, outcome: "shown", ownerExhbtId: S.x.e2 })), "m4"); await tick(); await S.s.updateDuplicateMatch(S.x.m4, "shown", "asked", null); await tick(); await S.s.updateDuplicateMatch(S.x.m3, "shown", "asked"); return [(await S.s.listJoinRequests(S.u("A"))).map((m) => m.id), (await S.s.listJoinRequests(S.u("A"), S.x.e1)).map((m) => m.id), await S.s.listJoinRequests(S.u("B"))]; });
  await step("updateDuplicateMatch", "declined; role left", async (S) => [await S.s.updateDuplicateMatch(S.x.m1, "asked", "declined"), await S.s.getDuplicateMatch(S.x.m1), await S.s.updateDuplicateMatch(NONE, "shown", "mine")]);
  await step("deleteFile", "a match keeps its row", async (S) => { await S.s.deleteFile(S.x.fb, S.u("B")); return (await S.s.getDuplicateMatch(S.x.m1))?.uploaderFileId; });
});

await section("referrals", async () => {
  await step("getReferralCode", "ten at once are one", async (S) => { const c = await Promise.all([..."0123456789"].map(() => S.s.getReferralCode(S.u("R1")))); S.x.code = c[0]; return [new Set(c).size, /^[a-z2-9]{8}$/.test(c[0]!), (await S.s.getReferralCode(S.u("R1"))) === c[0]]; });
  await step("findUserByReferralCode", "there, none, upper case", async (S) => [await S.s.findUserByReferralCode(S.x.code), await S.s.findUserByReferralCode("zzzzzzzz"), await S.s.findUserByReferralCode(S.x.code.toUpperCase())]);
  await step("getReferralCode", "nobody", async (S) => typeof (await S.s.getReferralCode(NONE)));
  await step("recordReferral", "self, ten at once, another referrer", async (S) => [await S.s.recordReferral(S.u("R1"), S.u("R1")), (await Promise.all([..."0123456789"].map(() => S.s.recordReferral(S.u("R1"), S.u("R2"))))).filter(Boolean).length, await S.s.recordReferral(S.u("A"), S.u("R2")), await S.s.recordReferral(S.u("R1"), S.u("R3"))]);
  await step("getReferralByReferred", "there, none", async (S) => [await S.s.getReferralByReferred(S.u("R2")), await S.s.getReferralByReferred(S.u("R1"))]);
  await step("markReferralEarned", "ten at once, none", async (S) => { const g = await Promise.all([..."0123456789"].map(() => S.s.markReferralEarned(S.u("R2")))); return [g.every((x) => x?.status === "earned"), await S.s.markReferralEarned(S.u("A"))]; });
  await step("listEarnedReferrals", "earned order, none", async (S) => { await tick(); await S.s.markReferralEarned(S.u("R3")); return [(await S.s.listEarnedReferrals(S.u("R1"))).map((r) => r.referredId), await S.s.listEarnedReferrals(S.u("R2"))]; });
  await step("markReferralCredited", "ten at once, none, then earned again", async (S) => { const id = (await S.s.getReferralByReferred(S.u("R2")))!.id; return [(await Promise.all([..."0123456789"].map(() => S.s.markReferralCredited(id, "txn")))).filter(Boolean).length, await S.s.markReferralCredited(NONE, "x"), await S.s.markReferralEarned(S.u("R2")), await S.s.getReferralByReferred(S.u("R2"))]; });
  await step("referralSummary", "some, none", async (S) => [await S.s.referralSummary(S.u("R1")), await S.s.referralSummary(S.u("R2"))]);
});

await section("billing", async () => {
  const t = (m: number) => new Date(Date.parse("2026-12-01T00:00:00Z") + m * 60000).toISOString();
  const sub = (S: Side, more = {}) => ({ userId: S.u("R1"), plan: "premium" as const, status: "active", customerId: "cus_1", subscriptionId: "sub_1", renewsAt: t(999), lastEventAt: t(10), ...more });
  const strip = (x: any) => { if (!x) return x; const { lastEventAt, ...r } = x; return r; };
  await step("planFor", "nobody, new", async (S) => [await S.s.planFor(NONE), await S.s.planFor(S.u("R1"))]);
  await step("getSubscription", "none", async (S) => [await S.s.getSubscription(S.u("R1")), await S.s.listSubscriptions(S.u("R1"))]);
  await step("upsertSubscription", "new, older, same time, newer", async (S) => [await S.s.upsertSubscription(sub(S)), await S.s.upsertSubscription(sub(S, { status: "canceled", lastEventAt: t(9) })), await S.s.planFor(S.u("R1")), await S.s.upsertSubscription(sub(S, { plan: "max" })), await S.s.planFor(S.u("R1")), strip(await S.s.getSubscription(S.u("R1")))]);
  await step("upsertSubscription", "one not from an event keeps the time", async (S) => [await S.s.upsertSubscription(sub(S, { lastEventAt: null, status: "past_due" })), await S.s.upsertSubscription(sub(S, { lastEventAt: t(5) })), await S.s.planFor(S.u("R1"))]);
  await step("listSubscriptions", "newest first; an ended one after a live one", async (S) => { await tick(); await S.s.upsertSubscription(sub(S, { subscriptionId: "sub_2", status: "canceled", plan: "premium" })); return [(await S.s.listSubscriptions(S.u("R1"))).map((x) => x.subscriptionId), (await S.s.getSubscription(S.u("R1")))?.subscriptionId, await S.s.planFor(S.u("R1"))]; });
  await step("upsertSubscription", "ten at once, one new row, latest wins", async (S) => { const l = await Promise.all([3, 9, 1, 7, 5, 2, 8, 4, 6, 0].map((n) => S.s.upsertSubscription(sub(S, { userId: S.u("R2"), subscriptionId: "sub_r", status: `s${n}`, lastEventAt: t(n) })))); return [l.includes(true), (await S.s.listSubscriptions(S.u("R2"))).map((x) => x.status)]; });
  for (const st of ["trialing", "unpaid", "incomplete", "incomplete_expired", "paused"]) await step("planFor", st, async (S) => { await S.s.upsertSubscription(sub(S, { userId: S.u("R3"), subscriptionId: "sub_s", status: st, lastEventAt: null, plan: "institutional", customerId: null, renewsAt: null })); return S.s.planFor(S.u("R3")); });
  await step("upsertSubscription", "account gone, ended", (S) => S.s.upsertSubscription(sub(S, { userId: NONE, subscriptionId: "sub_g", status: "canceled" })));
  await step("upsertSubscription", "account gone, live", (S) => S.s.upsertSubscription(sub(S, { userId: NONE, subscriptionId: "sub_g2" })));
  sql(`insert into institutions (id,name,licence_end) values ('11111111-1111-4111-8111-111111111111','Uni', current_date); update profiles set institution_id='11111111-1111-4111-8111-111111111111' where id='${D.u("C")}'`);
  say("a university licence on its last day gives:", await D.s.planFor(D.u("C")), "and with no end:", (sql("update institutions set licence_end=null"), await D.s.planFor(D.u("C"))));
  sql(`update profiles set institution_id=null where id='${D.u("C")}'`);
  // The app's own check and then its publish, twice at once, with one place left.
  const { canPublish } = await import("../lib/plan-rules");
  await step("publishExhbt", "two at once with one place left on the plan", async (S) => { const u = S.u("BIG"); await S.s.upsertSubscription(sub(S, { userId: u, subscriptionId: "sub_big", lastEventAt: null })); const ids = (await S.s.listExhbts(u)).map((e) => e.id); for (let i = 0; i < 3; i++) await S.s.publishExhbt(ids[i]!, u, "b" + i, { unchecked: true }); await Promise.all([3, 4].map(async (i) => { const ok = canPublish(await S.s.planFor(u), await S.s.listExhbts(u), ids[i]!).ok; if (ok) await S.s.publishExhbt(ids[i]!, u, "b" + i, { unchecked: true }); })); return { live: (await S.s.listExhbts(u)).filter((e) => e.status === "published").length, plan: await S.s.planFor(u) }; });
});

await section("bad ids", async () => {
  const d = doc("x"), t = new Date().toISOString(), A = (S: Side) => S.u("A");
  const calls: Record<string, (S: Side, i: string) => Promise<unknown>> = {
    getRoadmap: (S, i) => S.s.getRoadmap(i), attachPendingEmail: (S, i) => S.s.attachPendingEmail(i, "x@example.com"), saveRoadmapOutput: (S, i) => S.s.saveRoadmapOutput(i, out("x")), markEmailSent: (S, i) => S.s.markEmailSent(i), unlockRoadmap: (S, i) => S.s.unlockRoadmap(i, { email: "x@example.com", name: "x", linkedin: null, marketingOptIn: false }), listProjectIdeas: (S, i) => S.s.listProjectIdeas(i), claimIdeasRun: (S, i) => S.s.claimIdeasRun(i, { staleMs: 1, maxAttempts: 1, retry: false }), failIdeasRun: (S, i) => S.s.failIdeasRun(i), swapProjectIdea: (S, i) => S.s.swapProjectIdea(i, i, idea("x"), 3), confirmPlan: (S, i) => S.s.confirmPlan(i), getExhbt: (S, i) => S.s.getExhbt(i), saveExhbtDraft: (S, i) => S.s.saveExhbtDraft(i, A(S), d), publishExhbt: (S, i) => S.s.publishExhbt(i, A(S), "x"), unpublishExhbt: (S, i) => S.s.unpublishExhbt(i, A(S)), deleteExhbt: (S, i) => S.s.deleteExhbt(i, A(S)), getFile: (S, i) => S.s.getFile(i), ownedFileIds: (S, i) => S.s.ownedFileIds(A(S), [i]), attachFiles: (S, i) => S.s.attachFiles(A(S), S.x.e1, [i]), deleteFile: (S, i) => S.s.deleteFile(i, A(S)), listFiles: (S, i) => S.s.listFiles(A(S), i), setFileHash: (S, i) => S.s.setFileHash(i, A(S), H("a")), getJobLink: (S, i) => S.s.getJobLink(i), updateJobLink: (S, i) => S.s.updateJobLink(i, A(S), { intro: "x" }), deleteJobLink: (S, i) => S.s.deleteJobLink(i, A(S)), incrementJobLinkViews: (S, i) => S.s.incrementJobLinkViews(i), getSavedIdea: (S, i) => S.s.getSavedIdea(i, A(S)), savedTitlesForRoadmap: (S, i) => S.s.savedTitlesForRoadmap(A(S), i), removeSavedIdea: (S, i) => S.s.removeSavedIdea(i, A(S)), listMembers: (S, i) => S.s.listMembers(i), removeMember: (S, i) => S.s.removeMember(i, A(S)), listTeamVersions: (S, i) => S.s.listTeamVersions(i), getInvite: (S, i) => S.s.getInvite(i), listInvites: (S, i) => S.s.listInvites(i), renewInvite: (S, i) => S.s.renewInvite(i, i, H("9"), t), cancelInvite: (S, i) => S.s.cancelInvite(i, i), markInviteAccepted: (S, i) => S.s.markInviteAccepted(i), getDuplicateMatch: (S, i) => S.s.getDuplicateMatch(i), latestDuplicateMatch: (S, i) => S.s.latestDuplicateMatch(A(S), i), updateDuplicateMatch: (S, i) => S.s.updateDuplicateMatch(i, "shown", "mine"), listJoinRequests: (S, i) => S.s.listJoinRequests(A(S), i), markReferralCredited: (S, i) => S.s.markReferralCredited(i, "x"), reorderExhbts: (S, i) => S.s.reorderExhbts(A(S), [i]), emailFor: (S, i) => S.s.emailFor(i),
  };
  for (const [what, id] of [["an id that isn't there", NONE], ["not an id", BAD], ["an empty id", ""]] as const) {
    const throws: string[] = [], other: string[] = [], ok: string[] = [];
    for (const [k, f] of Object.entries(calls)) { const a = await ask(M, (S) => f(S, id)), b = await ask(D, (S) => f(S, id)); if (b.err && !a.err) throws.push(k); else if (JSON.stringify(a) !== JSON.stringify(b)) { other.push(k); console.log("OTHER", k, a, b); } else ok.push(k); }
    say(`${what}: alike ${ok.length}; differ ${other.join(", ") || "none"}; the database throws where memory doesn't (${throws.length}):`); for (let i = 0; i < throws.length; i += 14) say("   ", throws.slice(i, i + 14).join(", "));
  }
});

await section("text the database may refuse", async () => {
  const w: Record<string, (S: Side, t: string) => Promise<unknown>> = {
    createRoadmap: async (S, t) => (await S.s.getRoadmap(await S.s.createRoadmap({ email: null, input: input(t), inputHash: "z", ipHash: "z" })))?.input.targetRole,
    unlockRoadmap: async (S, t) => { await S.s.unlockRoadmap(S.x.r2, { email: "x@example.com", name: t, linkedin: null, marketingOptIn: false }); return (await S.s.getRoadmap(S.x.r2))?.pendingName; },
    saveRoadmapOutput: async (S, t) => { const id = await S.s.createRoadmap({ email: null, input: input("x"), inputHash: "z", ipHash: "z" }); await S.s.saveRoadmapOutput(id, out(t)); return (await S.s.getRoadmap(id))?.output?.targetRole; },
    swapProjectIdea: async (S, t) => { const id = await S.s.createRoadmap({ email: null, input: input("x"), inputHash: "z", ipHash: "z" }); await S.s.seedProjectIdeas(id, [idea(t)]); return (await S.s.listProjectIdeas(id))[0]?.title; },
    logEvent: async (S, t) => { await S.s.logEvent("figure_picked", S.u("C"), { t }); const e = await S.s.recentEventTimes("figure_picked", S.u("C"), 1); return e.length; },
    createLead: (S, t) => S.s.createLead({ name: t, email: "x@example.com", institution: "x", message: "" }),
    updatePortfolioProfile: async (S, t) => { await S.s.updatePortfolioProfile(S.u("C"), { bio: t }); return (await S.s.getPortfolioProfile(S.u("C"))).bio; },
    createExhbt: async (S, t) => (await S.s.getExhbt(await S.s.createExhbt(S.u("C"), doc(t))))?.doc.title,
    saveExhbtDraft: async (S, t) => { await S.s.saveExhbtDraft(S.x.e3, S.u("A"), doc("body", { gap: text(t) })); return (await S.s.getExhbt(S.x.e3))?.doc.gap; },
    savePortfolioLayout: async (S, t) => { await S.s.savePortfolioLayout(S.u("C"), { layout: { v: 1, slots: ["about"], tiles: { about: { text: t } }, header: { skills: true, linkedin: true } }, featuredExhbtId: null, hiddenIds: [], order: [] }); return (await S.s.getPortfolioProfile(S.u("C"))).layout.tiles.about?.text; },
    createJobLink: async (S, t) => { const id = await S.s.createJobLink({ userId: S.u("C"), company: t, roleTitle: "x", slug: "s" + Math.random(), slugStyle: "clean", intro: "", picks: [], listingText: t, listingUrl: null }); const l = await S.s.getJobLink(id); return [l?.company, l?.listingText]; },
    saveIdea: async (S, t) => { await S.s.saveIdea(S.u("BIG"), { roadmapId: S.x.r1, targetRole: "x", idea: idea(t) }); return (await S.s.listSavedIdeas(S.u("BIG")))[0]?.title; },
    addMember: async (S, t) => { await S.s.removeMember(S.x.e2, S.u("C")); await S.s.addMember({ exhbtId: S.x.e2, userId: S.u("C"), role: t }); return (await S.s.listMembers(S.x.e2))[0]?.role; },
    updateDuplicateMatch: async (S, t) => { const id = await S.s.createDuplicateMatch({ sha256: H("a"), uploaderId: S.u("B"), uploaderFileId: null, ownerId: S.u("A"), ownerFileId: null, ownerExhbtId: null, outcome: "shown" }); await S.s.updateDuplicateMatch(id, "shown", "asked", t); return (await S.s.getDuplicateMatch(id))?.role; },
    lookupUsername: (S, t) => S.s.lookupUsername(t), loginEmailForUsername: (S, t) => S.s.loginEmailForUsername(t), claimFirstUsername: (S, t) => S.s.claimFirstUsername(S.u("ADM"), t), findUserByReferralCode: (S, t) => S.s.findUserByReferralCode(t), getJobLinkBySlug: (S, t) => S.s.getJobLinkBySlug(S.u("A"), t), latestEventWith: (S, t) => S.s.latestEventWith("figure_picked", S.u("C"), "t", t), countRecentRoadmaps: (S, t) => S.s.countRecentRoadmaps(t, 1),
  };
  for (const [what, t] of [["an emoji", "a 🏆 b"], ["a null character", NUL], ["half an emoji", LONE]] as const) {
    const throws: string[] = [], other: string[] = [], ok: string[] = []; let msg = new Set<string>();
    for (const [k, f] of Object.entries(w)) { const a = await ask(M, (S) => f(S, t)), b = await ask(D, (S) => f(S, t)); if (b.err && !a.err) { throws.push(k); msg.add(b.err.slice(0, 90)); } else if (JSON.stringify(a) !== JSON.stringify(b)) { other.push(`${k} (${JSON.stringify(b.v ?? b.err)?.slice(0, 40)})`); console.log("OTHER", what, k, JSON.stringify(a), JSON.stringify(b)); } else ok.push(k); }
    say(`${what}: alike ${ok.length}: ${ok.join(", ")}`); if (throws.length) say(`${what}: the database throws: ${throws.join(", ")} | ${[...msg].join(" / ")}`); if (other.length) say(`${what}: answers differently: ${other.join(", ")}`);
  }
  // Text the store itself cuts, with an emoji across the cut.
  await step("createExhbt", "a title whose 80th place is half an emoji", async (S) => (await S.s.getExhbt(await S.s.createExhbt(S.u("C"), doc(CUT(80)))))?.doc.title.length);
  await step("saveExhbtDraft", "a title whose 80th place is half an emoji", (S) => S.s.saveExhbtDraft(S.x.e3, S.u("A"), doc(CUT(80) + " and more")));
  await step("addMember", "a role cut across an emoji", async (S) => { await S.s.removeMember(S.x.e2, S.u("C")); return S.s.addMember({ exhbtId: S.x.e2, userId: S.u("C"), role: CUT(40) }); });
  await step("saveIdea", "a job cut across an emoji", (S) => S.s.saveIdea(S.u("BIG"), { roadmapId: S.x.r1, targetRole: CUT(300), idea: idea("cut1") }));
  await step("seedProjectIdeas", "a title cut across an emoji", async (S) => { const id = await S.s.createRoadmap({ email: null, input: input("x"), inputHash: "z", ipHash: "z" }); await S.s.seedProjectIdeas(id, [idea(CUT(200))]); return (await S.s.listProjectIdeas(id)).length; });
  await step("createJobLink", "a company cut across an emoji", async (S) => typeof (await S.s.createJobLink({ userId: S.u("C"), company: CUT(120), roleTitle: "x", slug: "cut", slugStyle: "clean", intro: "", picks: [], listingText: null, listingUrl: null })));
  await step("createRoadmap", "a CV of 20,000 cut across an emoji, as cleanCvText cuts it", async (S) => { const { cleanCvText } = await import("../lib/cv-quality"); const cvText = cleanCvText(CUT(20000) + " more words"); return typeof (await S.s.createRoadmap({ email: null, input: { ...(input("x") as any), cvText }, inputHash: "z", ipHash: "z" })); });
  await step("createJobLink", "a job advert cut across an emoji, as the action cuts it", async (S) => { const { MAX_LISTING_CHARS } = await import("../lib/jobs/limits") as any; return typeof (await S.s.createJobLink({ userId: S.u("C"), company: "x", roleTitle: "x", slug: "cut2", slugStyle: "clean", intro: "", picks: [], listingText: CUT(MAX_LISTING_CHARS ?? 100).slice(0, MAX_LISTING_CHARS ?? 100), listingUrl: null })); });
  await step("swapProjectIdea", "weeks 0, 13, 2.5", async (S) => { const id = await S.s.createRoadmap({ email: null, input: input("x"), inputHash: "z", ipHash: "z" }); await S.s.seedProjectIdeas(id, [0, 13, 2.5].map((weeks) => idea("w", { weeks }))); return (await S.s.listProjectIdeas(id)).map((i) => i.weeks); });
});

await section("what the site's own checks let through", async () => {
  const { ProfileDraftSchema } = await import("../lib/portfolio-profile"); const { TilesSchema, layoutFromSections, withAim } = await import("../lib/portfolio-layout") as any; const { StartAnswersSchema } = await import("../lib/start-save");
  const base = { name: "Ada", headline: "", bio: "", location: "", lookingFor: "", linkedin: "", github: "", website: "", contactEmail: "", hideFromSearch: false };
  const tryIt = async (label: string, over: Record<string, string>) => { const p = ProfileDraftSchema.safeParse({ ...base, ...over }); if (!p.success) return say(`schema refuses ${label}:`, p.error.issues[0]?.message ?? ""); const d = p.data; await step("updatePortfolioProfile", `${label}, which the site's check lets through (${Object.values(over)[0]!.length} characters)`, async (S) => { await S.s.updatePortfolioProfile(S.u("C"), { name: d.name || null, headline: d.headline || null, bio: d.bio || null, location: d.location || null, lookingFor: d.lookingFor || null, linkedin: d.linkedin, github: d.github, website: d.website, contactEmail: d.contactEmail || null }); return "saved"; }); };
  const h = "Interdisciplinary biotechnology undergraduate specialising in computational bioinformatics, epidemiology, pharmaceutical manufacturing and environmental sustainability";
  console.log("headline words", h.split(/\s+/).length, h.length);
  await tryIt("a headline of 12 long words or fewer", { headline: h.split(/\s+/).slice(0, 12).join(" ") });
  await tryIt("the longest LinkedIn address", { linkedin: "linkedin.com/in/" + "a".repeat(100) });
  await tryIt("a website of 200 characters without https", { website: "example.com/" + "a".repeat(188) });
  await tryIt("a website of 190 with letters that are written longer", { website: "https://example.com/" + "é".repeat(60) });
  await tryIt("a 200 character website already in full", { website: "https://example.com/" + "a".repeat(180) });
  await tryIt("the longest GitHub address", { github: "github.com/" + "a".repeat(39) + "/" + "b".repeat(100) });
  await tryIt("the longest line for looking for", { lookingFor: "x".repeat(140) });
  await tryIt("the longest intro", { bio: ("w".repeat(11) + " ").repeat(58).trim() });
  await tryIt("the longest email", { contactEmail: "a".repeat(60) + "@" + "b".repeat(50) + ".co.uk" });
  for (const [label, about] of [["About me: 60 English words", "word ".repeat(60)], ["About me: 6,000 Chinese characters", "学".repeat(6000)], ["About me: 17,000 letters in one word", "a".repeat(17000)]] as const) { const p = TilesSchema.safeParse({ about: { text: about } }); if (!p.success) { say("schema refuses", label); continue; } await step("savePortfolioLayout", `${label}, which the site's check lets through`, async (S) => { await S.s.savePortfolioLayout(S.u("C"), { layout: withAim(layoutFromSections(["work", "about"], p.data, { skills: true, linkedin: true }), "x"), featuredExhbtId: null, hiddenIds: [], order: [] }); return "saved"; }); }
  const s = StartAnswersSchema.safeParse({ name: "é".repeat(60), aim: "Analyst 🏆 ".repeat(90), studyLine: "BSc Physics, Leeds, 2027" });
  if (s.success) await step("savePortfolioLayout", "the start's answers at their longest", async (S) => { await S.s.updatePortfolioProfile(S.u("C"), { name: s.data.name }); const p = await S.s.getOwnPortfolioProfile(S.u("C")); await S.s.savePortfolioLayout(S.u("C"), { layout: withAim(p.layout, s.data.aim), featuredExhbtId: null, hiddenIds: [], order: [] }); return (await S.s.getOwnPortfolioProfile(S.u("C"))).aim; }); else say("start answers refused", s.error.issues[0]);
  // fitAim cuts at 119 places: an emoji across it
  const a = StartAnswersSchema.safeParse({ aim: "x".repeat(118) + "🏆" + "y".repeat(40) });
  if (a.success) await step("savePortfolioLayout", "an aim the start cuts across an emoji", async (S) => { const p = await S.s.getOwnPortfolioProfile(S.u("C")); await S.s.savePortfolioLayout(S.u("C"), { layout: withAim(p.layout, a.data.aim), featuredExhbtId: null, hiddenIds: [], order: [] }); return "saved"; });
  const cut = z(doc, CUT(80) + " tail"); await step("createExhbt", "a file name saveForLater cuts across an emoji", async (S) => typeof (await S.s.createExhbt(S.u("C"), cut)));
});
function z(d: typeof doc, t: string) { return d(t.trim().slice(0, 80)); }

await section("admin", async () => {
  await both((S) => { if (S.n === "mem") setAdminForDevelopment(S.u("ADM")); else sql(`update profiles set role='exhbt_admin' where id='${S.u("ADM")}'`); });
  await step("isAdmin", "yes, no, nobody", async (S) => [await S.s.isAdmin(S.u("ADM")), await S.s.isAdmin(S.u("A")), await S.s.isAdmin(NONE)]);
  for (const [k, f] of [["adminRows", (S: Side) => S.s.adminRows(S.u("A"), "profiles", null)], ["adminAccounts", (S: Side) => S.s.adminAccounts(S.u("A"), { q: "", page: 1, pageSize: 5 })], ["adminAccount", (S: Side) => S.s.adminAccount(S.u("A"), S.u("B"))], ["adminPublishNumbers", (S: Side) => S.s.adminPublishNumbers(S.u("A"))]] as const) { const a = await ask(M, f as any), b = await ask(D, f as any); say(`${k} for someone who isn't an admin: mem ${a.err ?? "ANSWERS"}, db ${b.err ?? "ANSWERS"}`); }
  const T = ["profiles", "subscriptions", "roadmaps", "exhbts", "events", "pageViews", "aiCalls", "ideas", "savedIdeas", "referrals", "waitlist", "leads", "jobLinks", "members", "invites", "files", "matches"] as const;
  await both(async (S) => { await S.s.logEvent("page_view", null, { path: "/", referrer: "", is_portfolio: false }); await S.s.logEvent("roadmap_completed", null, { cached: true, inputTokens: 5 }); });
  for (const t of T) for (const since of [null, new Date(Date.now() - 864e5).toISOString()]) await step("adminRows", `${t}${since ? " since yesterday" : ""}: the fields of a row`, async (S) => { const r = await S.s.adminRows(S.u("ADM"), t, since); const x: any = {}; for (const row of r.rows as any[]) for (const k of Object.keys(row)) if (row[k] !== null && row[k] !== undefined) x[k] ??= typeof row[k]; return [r.truncated, r.rows.length > 0, x]; });
  await step("adminAccounts", "one by email, by username, nothing", async (S) => { const f = async (q: string) => { const r = await S.s.adminAccounts(S.u("ADM"), { q, page: 1, pageSize: 5 }); return [r.total, r.rows.map((x) => [x.id, x.plan, x.comp, x.username, x.roadmaps, x.exhbts])]; }; return [await f(S.e("a")), await f("BEE"), await f("zzzzzz")]; });
  for (const q of ["100%", "a,b", "a)b", "a.b", "\"x\"", "*", "\\", "né 🏆", NUL]) await step("adminAccounts", `search ${JSON.stringify(q)}`, async (S) => typeof (await S.s.adminAccounts(S.u("ADM"), { q, page: 1, pageSize: 5 })).total);
  await step("adminAccounts", "a page past the end", async (S) => (await S.s.adminAccounts(S.u("ADM"), { q: "", page: 900, pageSize: 50 })).rows);
  await step("adminAccount", "one, none, not an id", async (S) => { const a = (await S.s.adminAccount(S.u("ADM"), S.u("A")))!; return [a.role, a.roadmapList.length, a.exhbtList.length, a.files, a.aiCalls, a.plan, await S.s.adminAccount(S.u("ADM"), NONE), await S.s.adminAccount(S.u("ADM"), BAD)]; });
  await step("adminPublishNumbers", "first and second", async (S) => { const r = await S.s.adminPublishNumbers(S.u("ADM")); return [r.first, r.second, r.partial]; });
  await step("adminAccounts", "newest first, second page", async (S) => { const p = async (n: number) => (await S.s.adminAccounts(S.u("ADM"), { q: "", page: n, pageSize: 3 })).rows.map((r) => r.id); const [a, b] = [await p(1), await p(2)]; return [a.length, b.length, a.some((x) => b.includes(x))]; });
});

await section("export and delete", async () => {
  const camel = (k: string) => k.replace(/_(\w)/g, (_, c) => c.toUpperCase());
  await both(async (S) => { S.x.x = await S.s.exportUserData(S.u("A"), S.e("a")); S.x.xb = await S.s.exportUserData(S.u("TM")); });
  await step("exportUserData", "the parts and how many in each", async (S) => Object.fromEntries(Object.entries(S.x.x as object).map(([k, v]) => [k, Array.isArray(v) ? v.length : typeof v])));
  await step("exportUserData", "with no address given: invites to me", async (S) => (S.x.xb.invitesToYou as any[]).map((i) => i.email));
  const bad: string[] = []; const walk = (v: any, p: string) => { if (v && typeof v === "object") for (const [k, y] of Object.entries(v)) { if (/ip_?hash|token/i.test(k)) bad.push(p + "." + k); if (y === null && /^(projectIdeas|exhbts|files|curatedLinks|subscriptions|savedIdeas|team|invites|fileM|joinR|referralsY)/.test(k)) bad.push(k + " is null"); walk(y, p + "." + k); } }; walk(D.x.x, "");
  say("export on the database: parts missing or hashes left in:", bad.filter((b) => !/okens$/.test(b)).join(", ") || "none"); void camel;
  await both(async (S) => { S.x.g1 = await S.s.createExhbt(S.u("GONE"), doc("g")); S.x.tvg = await S.s.createExhbt(S.u("TM"), doc("tv"), { teamOf: S.x.g1 }); await S.s.addMember({ exhbtId: S.x.g1, userId: S.u("TM"), role: "" }); await S.s.addMember({ exhbtId: S.x.e1, userId: S.u("GONE"), role: "" });
    S.x.gi = crypto.randomUUID(); await S.s.createInvite({ id: S.x.gi, exhbtId: S.x.e2, email: S.e("gone"), role: "", tokenHash: H("7"), expiresAt: new Date().toISOString() });
    S.x.gr = await S.s.createRoadmap({ email: S.e("gone"), input: input("G"), inputHash: "g", ipHash: "g" }); await S.s.claimPendingRoadmaps(S.e("gone"), S.u("GONE")); await S.s.seedProjectIdeas(S.x.gr, [idea("g")]);
    await S.s.logEvent("exhbt_drafted", S.u("GONE"), { exhbtId: S.x.g1, ipHash: "gone-ip", buildId: "gb", n: 7, tag: "gone" }); await S.s.logAICall({ userId: S.u("GONE"), step: "roadmap", model: "m", inputTokens: 1, outputTokens: 1, costUsd: 1 });
    await S.s.upsertSubscription({ userId: S.u("GONE"), plan: "max", status: "canceled", customerId: null, subscriptionId: "sub_gone", renewsAt: null }); S.x.gf = crypto.randomUUID(); await S.s.createFile({ id: S.x.gf, userId: S.u("GONE"), bucket: "sources", path: "g/" + S.x.gf, mime: "m", bytes: 5, kind: "source", exhbtId: S.x.g1 });
    S.x.gm = await S.s.createDuplicateMatch({ sha256: H("a"), uploaderId: S.u("GONE"), uploaderFileId: S.x.gf, ownerId: S.u("A"), ownerFileId: null, ownerExhbtId: S.x.e1, outcome: "asked" }); await S.s.claimUsername(S.u("GONE"), "gone-1"); await S.s.claimUsername(S.u("GONE"), "gone-2"); await S.s.recordReferral(S.u("A"), S.u("GONE")); await S.s.savePortfolioLayout(S.u("GONE"), { layout: { v: 1, slots: [], tiles: {}, header: { skills: true, linkedin: true } } as any, featuredExhbtId: S.x.g1, hiddenIds: [], order: [] }); S.x.gl = await S.s.createJobLink({ userId: S.u("GONE"), company: "c", roleTitle: "r", slug: "g", slugStyle: "clean", intro: "", picks: [{ exhbtId: S.x.g1, reason: "r" }], listingText: null, listingUrl: null }); await S.s.saveIdea(S.u("GONE"), { roadmapId: S.x.gr, targetRole: "x", idea: idea("g") }); });
  await step("deleteUserData", "nothing of theirs is left; others keep theirs", async (S) => { await S.s.deleteUserData(S.u("GONE"), S.e("gone")); const u = S.u("GONE"); return { roadmap: await S.s.getRoadmap(S.x.gr), ideas: (await S.s.listProjectIdeas(S.x.gr)).length, exhbt: await S.s.getExhbt(S.x.g1), file: await S.s.getFile(S.x.gf), link: await S.s.getJobLink(S.x.gl), inv: await S.s.getInvite(S.x.gi), match: await S.s.getDuplicateMatch(S.x.gm), saved: (await S.s.listSavedIdeas(u)).length, subs: (await S.s.listSubscriptions(u)).length, members: (await S.s.listMembers(S.x.e1)).some((m) => m.userId === u), of: (await S.s.getExhbt(S.x.tvg))?.teamOf, names: [await S.s.lookupUsername("gone-1"), await S.s.lookupUsername("gone-2")], ref: await S.s.getReferralByReferred(u), email: S.n === "db" ? await S.s.emailFor(u) : null, events: await S.s.countRecentEventsForUser("exhbt_drafted", u, 1) }; });
  say("their event afterwards:", sql("select coalesce(user_id::text,'no user'), props from events where props->>'tag'='gone'"));
  await step("deleteUserData", "again", (S) => S.s.deleteUserData(S.u("GONE"), S.e("gone")));
  await step("deleteExhbt", "theirs, mine, again; featured clears; its files", async (S) => { await S.s.savePortfolioLayout(S.u("A"), { layout: { v: 1, slots: [], tiles: {}, header: { skills: true, linkedin: true } } as any, featuredExhbtId: S.x.e1, hiddenIds: [], order: [] }); const n = (await S.s.listFiles(S.u("A"))).length; return [await S.s.deleteExhbt(S.x.e1, S.u("B")), await S.s.deleteExhbt(S.x.e1, S.u("A")), await S.s.deleteExhbt(S.x.e1, S.u("A")), (await S.s.getPortfolioProfile(S.u("A"))).featuredExhbtId, (await S.s.getExhbt(S.x.tv2))?.teamOf, (await S.s.listMembers(S.x.e1)).length, await S.s.getInvite(S.x.inv3), (await S.s.getDuplicateMatch(S.x.m1))?.ownerExhbtId, n - (await S.s.listFiles(S.u("A"))).length]; });
  await step("getJobLink", "a pick whose project has gone", async (S) => (await S.s.getJobLink(S.x.l1))?.picks);
});

await section("times", async () => {
  const id = await D.s.createRoadmap({ email: null, input: input("t"), inputHash: "t", ipHash: "t" }); const r = (await D.s.getRoadmap(id))!;
  say("a time from the database:", r.createdAt, "| from memory:", new Date().toISOString(), "| clocks apart (ms):", Date.now() - Date.parse(r.createdAt));
  // A changed sign-in address
  await people("OLDMAIL"); const nu = `new-${email("oldmail")}`;
  await supabaseAdmin().auth.admin.updateUserById(uid("OLDMAIL"), { email: nu, email_confirm: true });
  say("sign-in address changed; the store's emailFor still says the old one:", (await D.s.emailFor(uid("OLDMAIL"))) === email("oldmail"));
  const again = await supabaseAdmin().auth.admin.createUser({ email: email("oldmail"), email_confirm: true }); say("a new account with the old address:", again.error ? `REFUSED ${again.error.status} ${again.error.message}` : "made");
});

const all = methods(); const missed = all.filter((m) => !called[m]?.db || !called[m]?.mem);
say(`methods in the interface: ${all.length} (${new Set(all).size} names); called on both: ${all.length - missed.length}; left out: ${missed.join(", ") || "none"}`);
say(`comparisons: alike ${same}, both throw ${bothThrow}, different ${diffs.length}; calls on the database ${Object.values(called).reduce((n, c) => n + c.db, 0)}`);
const q = new Map<string, number>(); for (const l of quiet) q.set(l.slice(0, 160), (q.get(l.slice(0, 160)) ?? 0) + 1); for (const [l, n] of q) say(`logged and not thrown (${n}):`, l);
