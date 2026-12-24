// The site with the seven parts on for everyone, on a real database: a new student from Home to a page of tiles with a job link; then a student from before.
import { readFileSync, cpSync, utimesSync, mkdirSync } from "node:fs";
import path from "node:path";
import { aiCalls, answers, APP, asks, chooseLink, complaints, done, email, expect, fault, finished, go, held, HOMEREADY, idOf, LAPTOP, log, logIn, mendThings, part, person, PHONE, pic, PROJREADY, q, rows, saw, say, server, typeIn, WWW } from "./kit.mjs";
server("on");
const N1 = "new-student@example.com", OLD = "old-student@example.com", NAME = "maya-walks-all";
const same = (what, got, want) => (JSON.stringify(got) === JSON.stringify(want) ? say(`${what}: ${JSON.stringify(got)}`) : fault(what, "is", got, "and should be", want));
const status = async (p, url) => (await p.goto(url))?.status();
const ready = (p) => expect(p.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 });
const theme = (p) => p.locator("[data-portfolio-home]").first().getAttribute("data-theme");
const layout = (id) => rows(`select portfolio_theme as theme, portfolio_layout as l from profiles where id='${id}'`)[0];
const doc = (id) => JSON.parse(q(`select blocks from exhbts where id='${id}'`));
const savedNow = (p) => expect(p.locator(`${HOMEREADY} [data-save]`).first()).toHaveAttribute("data-save", "saved", { timeout: 20_000 });

const ph = await person("the new student's phone", PHONE);
let tab = ph;
await part("every public page, as a stranger", async () => {
  const w = {}; for (const p of ["/", "/pricing", "/what-is-an-exhbt", "/how-to-read-an-exhbt", "/universities", "/demo", "/start", "/legal/privacy", "/legal/cookies", "/legal/terms", "/build"]) w[p] = await status(ph, WWW + p); say("on www:", w);
  const r = {}; for (const p of ["/build", "/login", "/login/new", "/roadmap/new", "/exhbts/new", "/exhbts/new?start=folder", "/portfolio", "/admin/try"]) r[p] = `${await status(ph, APP + p)} ${new URL(ph.url()).pathname}`; say("on the app:", r);
  log("of the pages"); ph.heard.splice(0);
}, ph);
await part("Home: a name typed, and the start opens with it", async () => {
  await ph.goto(WWW + "/"); const box = ph.locator(".front-own input").first(); await box.scrollIntoViewIfNeeded(); await box.fill("Maya Walks"); await ph.waitForTimeout(400); await saw(ph, "Home", 260); await pic(ph, "a1-home-name");
  await ph.locator(".front-own button[type=submit], .front-own form button").first().click(); await ph.waitForURL(/\/build/); await expect(ph.locator(".start[data-ready]")).toBeAttached({ timeout: 30_000 }); await ph.waitForTimeout(800); say("opened", ph.url().replace(APP, "")); await saw(ph, "the start", 220); say("the name it holds:", await ph.locator("#start-name").inputValue().catch(() => "no box"));
}, ph);
await part("the start, a new address, the link in the same browser (phone)", async () => {
  await answers(ph, { name: "Maya Walks", link: NAME, pics: "a" }); await asks(ph, /^Keep /); const m = await email(ph, N1); await saw(ph, "emailed", 200);
  tab = await ph.context().newPage(); Object.assign(tab, { heard: ph.heard, who: "the phone's new tab" }); await tab.goto(m.link); await asks(tab, /Building your exhbt|Here’s your exhbt|Your exhbt has a start/, 60_000); await finished(tab); await tab.waitForTimeout(1500); await saw(tab, "finished", 420); await pic(tab, "a7-finished");
  const id = idOf(N1); say("held", held(N1)); same("the look stored", layout(id).theme, "exhbt2"); same("the link", q(`select username from profiles where id='${id}'`), NAME);
  const x = rows(`select id from exhbts where user_id='${id}'`)[0]; const d = doc(x.id); say("the project's words:", { keys: Object.keys(d), flow: d.sections?.find((s) => s.type === "flow" || s.flow) ?? d.flow, turn: d.turn, tile: d.tile ?? d.result });
  log("of the build"); complaints(tab, "through the start");
}, tab);
await part("the exhbt editor on Free: the look menu, a look from a higher plan, the size of a tile", async () => {
  await tab.goto(APP + "/portfolio"); await ready(tab); await tab.waitForTimeout(1500); await saw(tab, "their exhbt on Free", 600); await pic(tab, "a9-editor"); say("the look drawn:", await theme(tab));
  const v = await person("a visitor", LAPTOP); same("the address on Free", await status(v, `https://${NAME}.exhbt.co.uk/`), 404); await saw(v, "what they read", 200); await v.context().close();
  log("of the editor"); complaints(tab, "in the editor");
}, tab);

const lap = await person("the new student's laptop", LAPTOP);
await part("the same student on a laptop: the folder, on Free", async () => {
  await logIn(lap, N1, "/portfolio"); await ready(lap); await lap.waitForTimeout(1000); await pic(lap, "b1-free");
  await lap.goto(APP + "/exhbts/new"); await saw(lap, "Add a project on Free", 500); await pic(lap, "b2-add"); await lap.goto(APP + "/exhbts/new?start=folder"); await saw(lap, "the folder on Free, plan full", 500); await pic(lap, "b3-folder-free"); log("of the folder on Free"); complaints(lap);
}, lap);
const uid = () => idOf(N1);
await part("on Max by hand: the folder, three projects drafted", async () => {
  q(`insert into subscriptions (user_id, plan, status, provider_subscription_id) values ('${uid()}','max','active','comp_walk6')`);
  const from = process.cwd() + "/e2e/fixtures/folder", to = "/tmp/zz/folder/tidy"; mkdirSync(path.dirname(to), { recursive: true }); cpSync(from + "/tidy", to, { recursive: true });
  for (const [f, v] of Object.entries(JSON.parse(readFileSync(from + "/tidy.key.json", "utf8")).files)) if (v.modified) utimesSync(path.join(to, f), new Date(v.modified), new Date(v.modified));
  await lap.goto(APP + "/exhbts/new?start=folder", { waitUntil: "networkidle" }); await lap.locator("#folder-files").setInputFiles(to); await expect(lap.locator('[data-screen="projects"]')).toBeVisible({ timeout: 90_000 }); await saw(lap, "the piles", 900); await pic(lap, "b4-piles");
  await lap.locator('[data-pile="Galaxy distances"]').getByRole("checkbox").click(); await lap.getByRole("button", { name: /^Draft 3 projects/ }).click(); await expect(lap.getByRole("heading", { level: 1, name: /drafts are on your exhbt/ })).toBeVisible({ timeout: 180_000 }); await saw(lap, "drafted", 500); await pic(lap, "b5-drafted");
  say("held", held(N1)); log("of the folder"); complaints(lap, "through the folder");
}, lap);
const ids = () => rows(`select id, left(title,50) as title, public_slug as slug, status from exhbts where user_id='${uid()}' order by created_at`);
await part("each project read through, ticked and published", async () => {
  for (const x of ids()) {
    await lap.goto(`${APP}/exhbts/${x.id}/edit`); await expect(lap.locator(PROJREADY)).toBeAttached({ timeout: 45_000 }); await lap.waitForTimeout(900); await lap.locator("header[data-topbar]").getByRole("button", { name: /^(Review|Publish)/ }).first().click();
    const pub = lap.locator("dialog[data-sheet=publish]"); await expect(pub).toBeVisible(); say(`the sheet for “${x.title}”:`, (await pub.innerText()).replace(/\s+/g, " ").slice(0, 420));
    for (let i = 0; i < 24; i++) { const ok = pub.getByRole("button", { name: /^(That's right|Right)/ }).first(); if (!(await ok.isVisible().catch(() => false))) break; await ok.click(); await lap.waitForTimeout(150); }
    const agree = pub.getByLabel("This is my work, and the numbers are true"); await agree.check().catch(() => say("no box to tick")); const press = pub.getByRole("button", { name: "Publish", exact: true }); if (!(await press.isEnabled().catch(() => false))) { say("still to do:", (await pub.innerText()).replace(/\s+/g, " ").slice(0, 700)); await pic(lap, "b6-stuck-" + x.id.slice(0, 4)); continue; }
    await press.click(); await lap.waitForURL(/\/portfolio\?at=/, { timeout: 45_000 }).catch(async () => { say("not sent on:", (await pub.innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 300)); await pic(lap, "b6-after-" + x.id.slice(0, 4)); }); await ready(lap).catch(() => {});
  }
  say("the projects:", ids()); log("of publishing"); complaints(lap, "through publishing");
}, lap);
await part("the look: Gallery tried, kept, undone, kept again; a tile made Full; both in the table", async () => {
  await lap.goto(APP + "/portfolio"); await ready(lap); await lap.waitForTimeout(1500); await saw(lap, "their exhbt on Max", 500); await pic(lap, "c1-exhbt");
  const open = () => lap.getByRole("toolbar", { name: "Your exhbt" }).getByRole("button", { name: "Look" }).click(); await open(); const menu = lap.locator("[data-themes-menu]"); await expect(menu).toBeVisible(); say("looks offered:", await menu.locator(".pe-theme").evaluateAll((l) => l.map((e) => e.getAttribute("data-look-option") + (e.dataset.locked === "true" ? " locked" : "")))); same("Earlier looks for a new account", await lap.locator(".pe-earlier").count(), 0);
  await menu.locator('.pe-theme[data-look-option="gallery"]').click(); await lap.waitForTimeout(700); same("drawn", await theme(lap), "gallery"); same("stored before Use", layout(uid()).theme, "exhbt2"); await menu.getByRole("button", { name: "Use Gallery" }).click(); await savedNow(lap); await lap.waitForTimeout(1500); same("stored after Use", layout(uid()).theme, "gallery"); await lap.keyboard.press("Escape"); await pic(lap, "c2-gallery");
  await lap.locator("#pe-undo").click(); await lap.waitForTimeout(2500); same("after Undo", [await theme(lap), layout(uid()).theme], ["exhbt2", "exhbt2"]);
  await open(); await menu.locator('.pe-theme[data-look-option="gallery"]').click(); await menu.getByRole("button", { name: "Use Gallery" }).click(); await lap.keyboard.press("Escape"); await savedNow(lap);
  const tile = lap.locator("[data-wall-tile]").last(); const id = await tile.getAttribute("data-wall-tile"); await tile.scrollIntoViewIfNeeded(); await tile.locator("[data-wall-cover]").first().click(); await lap.locator('[data-wall-tools] [data-size="4"]').click(); await savedNow(lap); await lap.waitForTimeout(1500); say("the sizes stored:", layout(uid()).l.tiles?.sizes ?? layout(uid()).l, "for", id); await pic(lap, "c3-full");
  await typeIn(lap, HOMEREADY, "profile.headline", "Physics student who likes a clear graph"); log("of the look and the tile"); complaints(lap, "in the editor");
}, lap);
await part("a visitor on a laptop and a phone: the exhbt, a project, the link's picture", async () => {
  for (const [size, tag] of [[LAPTOP, "laptop"], [PHONE, "phone"]]) {
    const v = await person("a visitor", size); const home = `https://${NAME}.exhbt.co.uk`; say(`${tag}: home`, await status(v, home + "/")); await v.waitForTimeout(1200); say("  look:", await theme(v), "tiles:", await v.locator(".hg-tile").evaluateAll((l) => l.map((t) => t.dataset.z)), "sideways:", await v.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await saw(v, "their exhbt", 600); await pic(v, `v-${tag}-home`);
    for (const x of ids().filter((x) => x.slug).slice(0, 2)) { say(`  /${x.slug}:`, await status(v, `${home}/${x.slug}`)); await v.waitForTimeout(900); say("  a story:", await v.locator('[data-part="story"]').count(), "graph of the engine's:", await v.locator('[class^="gx"]').count()); await saw(v, "the project", 500); await pic(v, `v-${tag}-${x.slug.slice(0, 12)}`); }
    const pics = await v.evaluate(async () => { const out = {}; for (const m of document.querySelectorAll('meta[property="og:image"]')) { const r = await fetch(new URL(m.content).pathname + new URL(m.content).search); out[new URL(m.content).pathname] = `${r.status} ${r.headers.get("content-type")} ${(await r.blob()).size}b`; } return out; }); say("  the link's picture:", pics);
    log(`of the visitor's ${tag}`); complaints(v); await v.context().close();
  }
}, lap);
await part("a page for a job: made, checked, its link off until it is copied", async () => {
  await lap.goto(APP + "/job-links/new"); await expect(lap.locator("form[data-ready=true]")).toBeAttached(); await lap.locator("#company").fill("Lloyds 🏦"); await lap.locator("#role").fill("Junior data analyst");
  await lap.locator("#description").fill("Junior data analyst at Lloyds. You will clean and check data in SQL and Python, build dashboards, and explain what you find to people who do not work with data. We are looking for somebody who can test an idea properly, write clearly, and say how sure they are of a result. You will work with product managers and engineers each week, keep notes others can follow, and present once a month.");
  await lap.getByRole("button", { name: "Pick my projects" }).click(); await lap.waitForURL(/\/(job-links\/[0-9a-f-]{36}|portfolio)/, { timeout: 60_000 }); await lap.waitForTimeout(3500); say("sent to", lap.url().replace(APP, "")); await saw(lap, "the page for the job", 900); await pic(lap, "d1-job");
  const l = () => rows(`select * from curated_links where user_id='${uid()}'`)[0]; say("in the table:", Object.fromEntries(Object.entries(l()).filter(([, v]) => v !== null).map(([k, v]) => [k, typeof v === "string" ? v.slice(0, 60) : v]))); const at = `https://${NAME}.exhbt.co.uk/${l().collection_slug}`;
  const v = await person("an employer", PHONE); same("before Copy link", await status(v, at), 404); await lap.context().grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {}); await lap.locator("[data-job-bar]").getByRole("button", { name: "Copy link" }).click(); await lap.waitForTimeout(3000); await pic(lap, "d2-copied"); same("in the table now", l().status, "live"); same("after it", await status(v, at), 200); await v.waitForTimeout(1500); await saw(v, "the job page", 800); await pic(v, "d3-employer"); say("robots:", await v.locator("meta[name=robots]").getAttribute("content").catch(() => "none"));
  await lap.goto(APP + "/job-links"); await saw(lap, "their job links", 300); await lap.goto(`${APP}/job-links/${l().id}`); await saw(lap, "the link's settings", 500); log("of the job link"); complaints(v); complaints(lap, "making it"); await v.context().close();
}, lap);
await part("the account deleted: nothing of theirs is left", async () => {
  const id = uid(); await lap.goto(APP + "/account"); await expect(lap.locator('form[action="/api/account/delete"][data-ready=true]')).toBeAttached(); await lap.getByLabel("I understand this deletes everything.").check(); await lap.getByRole("button", { name: "Delete my account" }).click(); await lap.waitForTimeout(6000); await saw(lap, "after the deletion", 200);
  const left = {}; for (const { table_name: t, column_name: c } of rows(`select table_name, column_name from information_schema.columns where table_schema='public' and column_name in ('user_id','owner_id','id','referrer_id','referred_id','invited_by') and data_type='uuid'`)) { const n = Number(q(`select count(*) from public.${t} where ${c}='${id}'`)); if (n) left[`${t}.${c}`] = n; }
  same("rows left", left, {}); same("files left", Number(q(`select count(*) from storage.objects where name like '%${id}%'`)), 0); same("the account", idOf(N1), ""); log("of the deletion"); lap.heard.splice(0);
}, lap);

const old = await person("the student from before", LAPTOP);
await part("a student from before today: their page keeps its look, and is offered the new ones", async () => {
  await logIn(old, OLD, "/portfolio"); await ready(old); const id = idOf(OLD); q(`update profiles set created_at='2026-11-20 10:00:00+00', name='Sam Before', headline='Maths graduate', username='sam-before' where id='${id}'`); q(`update auth.users set created_at='2026-11-20 10:00:00+00' where id='${id}'`); q(`insert into subscriptions (user_id, plan, status, provider_subscription_id) values ('${id}','max','active','comp_old')`);
  await old.goto(APP + "/exhbts/new?start=blank"); await old.getByRole("button", { name: "Use the Case study layout" }).click(); await expect(old.locator(PROJREADY)).toBeAttached({ timeout: 45_000 }); await typeIn(old, PROJREADY, "title", "A project from November"); const x = old.url().match(/exhbts\/([0-9a-f-]{36})/)[1]; q(`update exhbts set created_at='2026-11-21 10:00:00+00' where id='${x}'`);
  await old.goto(APP + "/portfolio"); await ready(old); await old.waitForTimeout(1500); say("their look:", await theme(old), "stored:", layout(id).theme, "tiles on their page:", await old.locator("[data-wall-tile]").count()); await saw(old, "their exhbt", 700); await pic(old, "o1-before");
  await old.getByRole("toolbar", { name: "Your exhbt" }).getByRole("button", { name: "Look" }).click(); const menu = old.locator("[data-themes-menu]"); await expect(menu).toBeVisible(); say("Earlier looks:", await menu.locator(".pe-earlier [data-look-option]").count(), "open:", await menu.locator(".pe-earlier").getAttribute("open")); await pic(old, "o2-look");
  await menu.locator('.pe-theme[data-look-option="plate"]').click(); await menu.getByRole("button", { name: "Use Plate" }).click(); await savedNow(old); await old.waitForTimeout(1500); same("stored", layout(id).theme, "plate"); await old.keyboard.press("Escape"); await old.locator("#pe-undo").click(); await old.waitForTimeout(2500); say("after Undo:", await theme(old), layout(id).theme); log("of the student from before"); complaints(old, "in the editor");
}, old);
say("AI calls in all:", aiCalls().length); log("at the end"); await done();
