// Today's site as a student uses it, with the new start switched off: a roadmap, an account, a project from a file, the address,
// what a visitor sees, a job link, the note about the names, the data download and the deletion; then a password account.
import { existsSync, readFileSync } from "node:fs";
import { aiCalls, APP, complaints, done, expect, fault, held, HOMEREADY, idOf, LAPTOP, log, logIn, mailed, mails, part, PDF, person, PHONE, pic, PROJREADY, q, rows, say, saw, server, typeIn, mendThings, WWW } from "./kit.mjs";
server();
const S1 = "student-today@example.com", S2 = "student-password@example.com", NAME = "alex-walks-today";
const CV = "Alex McNeil. BSc Physics, University of St Andrews, 2026. Final-year project on appointment reminders using Python and pandas, with a logistic regression across 14,000 records. Part-time retail supervisor, 2023-2025.";
const JOB = "Junior data analyst at Lloyds. You will clean and check data in SQL and Python, build dashboards, and explain what you find to people who do not work with data. We are looking for somebody who can test an idea properly, write clearly, and say how sure they are of a result. You will work with product managers and engineers each week, keep notes others can follow, and present once a month. Experience with pandas, statistics and experiment design helps. A degree in a subject with numbers in it is useful but not required.";
const status = async (p, url) => { const r = await p.goto(url); return r?.status(); };
const asVisitor = async (size = LAPTOP) => person("a visitor", size);
const same = (what, got, want) => (JSON.stringify(got) === JSON.stringify(want) ? say(`${what}: ${JSON.stringify(got)}`) : fault(what, "is", got, "and should be", want));

const lap = await person("the student's laptop", LAPTOP);
await part("the start is off for everybody, and today's pages answer", async () => {
  const r = {}; for (const p of ["/build", "/login", "/login/new", "/roadmap/new", "/exhbts/new", "/portfolio", "/account", "/admin", "/admin/try", "/api/build/state"]) r[p] = await status(lap, APP + p);
  say("on the app:", r); const w = {}; for (const p of ["/", "/pricing", "/what-is-an-exhbt", "/how-to-read-an-exhbt", "/universities", "/demo", "/legal/privacy", "/legal/cookies", "/legal/terms", "/build"]) w[p] = await status(lap, WWW + p);
  say("on www:", w); same("the start's page", r["/build"], 404); same("the start's requests", r["/api/build/state"], 404); same("the admin's page", r["/admin/try"], 404);
  log("of the pages"); lap.heard.splice(0);
}, lap);
await part("a roadmap, with a CV, by somebody with no account", async () => {
  await lap.goto(`${APP}/roadmap/new?role=${encodeURIComponent("Junior data analyst")}`); await expect(lap.locator("form[data-ready=true]")).toBeAttached();
  await lap.getByText("Paste", { exact: true }).click(); await lap.locator("#cvPaste").fill(CV); await lap.getByRole("button", { name: /Continue/ }).click();
  await lap.getByLabel("Recently graduated").check(); await lap.locator("#education").fill("BSc Physics, University of St Andrews, 2026. First class."); await lap.getByRole("button", { name: /See my roadmap/ }).click();
  await lap.waitForURL(/\/roadmap\/[0-9a-f-]{36}/, { timeout: 60_000 }); await expect(lap.getByRole("heading", { level: 1, name: /Your roadmap to/ })).toBeVisible({ timeout: 60_000 }); await saw(lap, "the roadmap", 420); await pic(lap, "t1-roadmap");
  const at = lap.url().split("?")[0]; await lap.goto(at + "?view=projects"); await saw(lap, "the ideas' gate", 300);
  await lap.getByLabel("Name").fill("Alex McNeil"); await lap.getByLabel("Email", { exact: true }).fill(S1); await lap.getByRole("button", { name: "Show my ideas" }).click();
  await expect(lap.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible({ timeout: 60_000 }); await saw(lap, "the ideas", 420); await pic(lap, "t2-ideas");
  say("in the table:", rows(`select left(input_json->>'targetRole',40) as role, user_id is not null as owned, pending_email is not null as pending, jsonb_array_length(coalesce(output_json->'projects','[]')) as ideas, jsonb_array_length(coalesce(output_json->'skillMap','[]')) as skills from roadmaps`)); say("emails so far:", mails(S1).map((m) => m.subject));
  log("of the roadmap"); complaints(lap, "through the roadmap");
}, lap);
await part("an account by the emailed link, and the roadmap is theirs", async () => {
  await logIn(lap, S1, "/portfolio"); await expect(lap.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 }); await saw(lap, "their exhbt, empty", 500); await pic(lap, "t3-empty");
  say("in the table:", rows(`select left(input_json->>'targetRole',40) as role, user_id is not null as owned from roadmaps`)); await lap.goto(APP + "/roadmap"); await saw(lap, "their roadmaps", 260);
  say("held", held(S1)); log("of the account"); complaints(lap);
}, lap);
let project = "";
await part("a project from a file, on Free", async () => {
  await lap.goto(APP + "/exhbts/new"); await saw(lap, "Add a project", 330); await pic(lap, "t4-add");
  await lap.goto(APP + "/exhbts/new?start=draft"); await expect(lap.locator("form[data-ready=true]")).toBeAttached(); await saw(lap, "Draft it from your files", 400);
  await lap.locator("#files").setInputFiles(PDF); await expect(lap.getByTestId("file-status")).toContainText("uploaded", { timeout: 60_000 }); say("the file:", (await lap.getByTestId("file-status").innerText()).replace(/\s+/g, " ").slice(0, 160));
  await lap.locator("#notes").fill("Done with two GP practices over six weeks."); await lap.getByRole("button", { name: "Draft my write-up" }).click();
  await lap.waitForURL(/\/exhbts\/[0-9a-f-]{36}\/edit$/, { timeout: 90_000 }); project = lap.url().match(/exhbts\/([0-9a-f-]{36})/)[1];
  await expect(lap.locator(PROJREADY)).toBeAttached({ timeout: 45_000 }); await lap.waitForTimeout(1200); await saw(lap, "the project editor", 600); await pic(lap, "t5-project-editor");
  say("held", held(S1)); log("of the draft"); complaints(lap, "through the draft");
}, lap);
await part("words changed and the page left at once: both are kept", async () => {
  await typeIn(lap, PROJREADY, "title", "Do later reminders cut missed appointments?", { wait: false });
  await lap.locator("header[data-topbar] a").first().click(); await lap.waitForURL(/\/portfolio/); await expect(lap.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 }); await lap.waitForTimeout(2500);
  same("the title in the table", q(`select blocks->>'title' from exhbts where id='${project}'`), "Do later reminders cut missed appointments?");
  await typeIn(lap, HOMEREADY, "profile.headline", "Physics graduate who tests ideas on real data", { wait: false }); await lap.getByRole("banner").getByRole("link", { name: "Account", exact: true }).first().click(); await lap.waitForURL(/\/account/); await lap.waitForTimeout(2500);
  same("the headline in the table", q(`select headline from profiles where id='${idOf(S1)}'`), "Physics graduate who tests ideas on real data");
  log("of the changes"); complaints(lap, "leaving editors");
}, lap);
await part("a change left by typing another address: kept in the browser, and offered back", async () => {
  await lap.goto(APP + "/portfolio"); await expect(lap.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 }); await typeIn(lap, HOMEREADY, "profile.headline", "Physics graduate, data and sport", { wait: false }); await lap.goto(APP + "/account"); await lap.waitForTimeout(1500);
  say("in the table meanwhile:", q(`select headline from profiles where id='${idOf(S1)}'`)); await lap.goto(APP + "/portfolio"); await expect(lap.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 }); await lap.waitForTimeout(800); await saw(lap, "the exhbt again", 300); await pic(lap, "t5b-offer");
  const back = lap.getByRole("button", { name: "Put back your last changes" }); if (await back.isVisible().catch(() => false)) { await back.click(); await expect(lap.locator(`${HOMEREADY} [data-save]`).first()).toHaveAttribute("data-save", "saved", { timeout: 20_000 }); }
  same("the headline once put back", q(`select headline from profiles where id='${idOf(S1)}'`), "Physics graduate, data and sport"); log("of the offer"); complaints(lap, "coming back");
}, lap);
await part("on Free the publish button says Review, and the sheet says why", async () => {
  await lap.goto(`${APP}/exhbts/${project}/edit`); await expect(lap.locator(PROJREADY)).toBeAttached({ timeout: 45_000 });
  await lap.locator("header[data-topbar]").getByRole("button", { name: /^Review/ }).first().click(); await lap.waitForTimeout(900); say("the sheet on Free:", (await lap.locator("dialog[data-sheet=publish]").innerText()).replace(/\s+/g, " ").slice(0, 420)); await pic(lap, "t6-free-publish");
}, lap);
let slug = "";
await part("on Max by hand: a photo, the address, and the project put online", async () => {
  q(`insert into subscriptions (user_id, plan, status, provider_subscription_id) values ('${idOf(S1)}','max','active','comp_walk3')`);
  await lap.goto(APP + "/portfolio"); await expect(lap.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 });
  const png = Buffer.from((await lap.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 640; const x = c.getContext("2d"); x.fillStyle = "#00755d"; x.fillRect(0, 0, 640, 640); x.fillStyle = "#e3fcf0"; x.beginPath(); x.arc(320, 250, 120, 0, 7); x.arc(320, 620, 240, 0, 7); x.fill(); return c.toDataURL("image/png").split(",")[1]; })), "base64");
  await lap.locator(`${HOMEREADY} [data-photo-button]`).getByRole("button", { name: "Add a photo" }).click(); const photo = lap.locator('[data-sheet="photo"]'); await photo.getByTestId("photo-input").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: png });
  await expect(photo.getByRole("status").filter({ hasText: "Photo saved." })).toBeVisible({ timeout: 45_000 }); await lap.keyboard.press("Escape"); await lap.waitForTimeout(500);
  await lap.getByRole("button", { name: "Claim your address" }).first().click(); const sheet = lap.locator('[data-sheet="address"]'); await sheet.getByRole("textbox", { name: "Username" }).fill(NAME); await expect(sheet.getByText("Available.")).toBeVisible({ timeout: 20_000 }); await sheet.getByRole("button", { name: "Claim username" }).click();
  await expect(sheet.locator('[data-address="share"]')).toBeVisible({ timeout: 20_000 }); same("the name in the table", q(`select username from profiles where id='${idOf(S1)}'`), NAME);
  const v = await asVisitor(); say("a visitor before anything is live:", await status(v, `https://${NAME}.exhbt.co.uk/`)); await v.context().close();
  await lap.goto(`${APP}/exhbts/${project}/edit`); await expect(lap.locator(PROJREADY)).toBeAttached({ timeout: 45_000 }); await lap.locator("header[data-topbar]").getByRole("button", { name: "Review and publish" }).click();
  const pub = lap.locator("dialog[data-sheet=publish]"); await expect(pub).toBeVisible(); say("the sheet on Max:", (await pub.innerText()).replace(/\s+/g, " ").slice(0, 500)); await mendThings(lap, ["Reminders sent three hours before cut missed appointments the most."]);
  for (let i = 0; i < 12; i++) { const ok = pub.getByRole("button", { name: /^That's right/ }).first(); if (!(await ok.isVisible().catch(() => false))) break; await ok.click(); await lap.waitForTimeout(200); }
  await pub.getByLabel("This is my work, and the numbers are true").check(); await pic(lap, "t7-publish"); await pub.getByRole("button", { name: "Publish", exact: true }).click();
  await lap.waitForURL(/\/portfolio\?at=/, { timeout: 45_000 }); await expect(lap.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 }); await lap.waitForTimeout(1500); await saw(lap, "their exhbt with it live", 500); await pic(lap, "t8-live");
  slug = q(`select public_slug from exhbts where id='${project}'`); say("held", held(S1)); log("of publishing"); complaints(lap, "through publishing");
}, lap);
await part("a visitor, on a laptop and a phone", async () => {
  for (const [size, tag] of [[LAPTOP, "laptop"], [PHONE, "phone"]]) {
    const v = await asVisitor(size); const home = `https://${NAME}.exhbt.co.uk`; say(`${tag}: home`, await status(v, home + "/")); await v.waitForTimeout(1200);
    say("  title:", await v.title(), "| robots:", await v.locator("meta[name=robots]").getAttribute("content").catch(() => "none"), "| photo:", await v.locator("[data-avatar]").first().getAttribute("data-avatar").catch(() => "?")); await saw(v, "their exhbt", 420); await pic(v, `v-${tag}-home`);
    await v.getByRole("link", { name: /Do later reminders/ }).first().click(); await v.waitForURL(new RegExp(`/${slug}$`)); await expect(v.locator("[data-exhbt-page]")).toHaveCount(1); await v.waitForTimeout(1200); await saw(v, "the project", 420); await pic(v, `v-${tag}-project`);
    const pics = await v.evaluate(async () => { const out = {}; for (const m of document.querySelectorAll('meta[property="og:image"]')) { const r = await fetch(new URL(m.content).pathname + new URL(m.content).search); out[new URL(m.content).pathname] = `${r.status} ${r.headers.get("content-type")} ${(await r.blob()).size}b`; } return out; }); say("  the link's picture:", pics);
    say("  a project that isn't there:", await status(v, `${home}/nothing-here`), "| the draft's address on the app:", await status(v, `${APP}/exhbts/${project}/edit`), v.url().slice(0, 80));
    log(`of the visitor's ${tag}`); v.heard.splice(0, v.heard.length, ...v.heard.filter((l) => !/404/.test(l))); complaints(v); await v.context().close();
  }
}, lap);
await part("a change after publishing waits until it is published", async () => {
  await lap.goto(`${APP}/exhbts/${project}/edit`); await expect(lap.locator(PROJREADY)).toBeAttached({ timeout: 45_000 }); await typeIn(lap, PROJREADY, "title", "Do reminders three hours before cut missed appointments?");
  const seen = async () => { const v = await asVisitor(); await v.goto(`https://${NAME}.exhbt.co.uk/${slug}`); const t = await v.locator("h1").first().innerText(); await v.context().close(); return t; };
  same("a visitor before", await seen(), "Do later reminders cut missed appointments?");
  await lap.locator("header[data-topbar]").getByRole("button", { name: /^(Review and publish|Publish changes)/ }).first().click(); const pub = lap.locator("dialog[data-sheet=publish]"); await expect(pub).toBeVisible(); await pub.getByLabel("This is my work, and the numbers are true").check(); await pub.getByRole("button", { name: "Publish changes", exact: true }).click(); await expect(pub.getByText("Your changes are live on your exhbt.")).toBeVisible({ timeout: 30_000 });
  same("a visitor after", await seen(), "Do reminders three hours before cut missed appointments?"); log("of the change"); complaints(lap);
}, lap);
await part("a job link", async () => {
  await lap.goto(APP + "/job-links/new"); await expect(lap.locator("form[data-ready=true]")).toBeAttached(); await lap.locator("#company").fill("Lloyds 🏦"); await lap.locator("#role").fill("Junior data analyst"); await lap.locator("#description").fill(JOB); await lap.getByRole("button", { name: "Pick my projects" }).click();
  await lap.waitForURL(/\/(job-links\/[0-9a-f-]{36}|portfolio\?.*job)/, { timeout: 60_000 }); await lap.waitForTimeout(3500); await saw(lap, "the job link", 700); await pic(lap, "t9-job-link");
  const l = rows(`select * from curated_links where user_id='${idOf(S1)}'`)[0]; l.slug = l.collection_slug; say("in the table:", Object.fromEntries(Object.entries(l).filter(([, v]) => v !== null).map(([k, v]) => [k, typeof v === "string" ? v.slice(0, 60) : v])));
  const v = await asVisitor(PHONE); say("an employer:", await status(v, `https://${NAME}.exhbt.co.uk/for/${l.slug}`), v.url()); if (!(await v.locator("[data-job-page]").count())) { const href = await lap.evaluate((s) => [...document.querySelectorAll("a[href]")].map((a) => a.href).find((h) => h.includes(s)), l.slug); say("the page's own address:", href ?? "not on the page"); if (href) say("an employer there:", await status(v, href)); }
  await v.waitForTimeout(1500); await saw(v, "the job page", 600); await pic(v, "v-job"); say("robots:", await v.locator("meta[name=robots]").getAttribute("content").catch(() => "none"));
  await v.waitForTimeout(1500); say("views in the table:", q(`select view_count from curated_links where id='${l.id}'`)); log("of the job link"); complaints(v); complaints(lap, "making it"); await v.context().close();
}, lap);
await part("somebody who knew the old names is told once", async () => {
  await lap.goto(APP + "/portfolio"); await expect(lap.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 }); same("the note, for a project made today", await lap.locator("[data-names-note]").count(), 0);
  q(`update exhbts set created_at='2026-12-10 09:30:00+00' where id='${project}'`); await lap.reload(); await expect(lap.locator("[data-names-note]")).toBeVisible({ timeout: 45_000 }); say("the note:", (await lap.locator("[data-names-note]").innerText()).replace(/\s+/g, " ")); await pic(lap, "t10-note");
  await lap.getByRole("button", { name: "Close this note" }).click(); await lap.waitForTimeout(800); await lap.reload(); await expect(lap.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 }); await lap.waitForTimeout(800); same("the note, once closed", await lap.locator("[data-names-note]").count(), 0); log("of the note"); complaints(lap);
}, lap);
await part("the data download, made when it is asked for", async () => {
  const asked = []; lap.on("request", (r) => r.url().includes("/api/account/export") && asked.push(r.url())); await lap.goto(APP + "/account"); await lap.getByRole("link", { name: "Download my data" }).scrollIntoViewIfNeeded(); await lap.waitForTimeout(2000); same("asked for before the press", asked.length, 0);
  const [file] = await Promise.all([lap.waitForEvent("download"), lap.getByRole("link", { name: "Download my data" }).click()]); const d = JSON.parse(readFileSync(await file.path(), "utf8")); same("asked for after it", asked.length, 1);
  say("in the file:", Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Array.isArray(v) ? v.length : v && typeof v === "object" ? Object.keys(v).length + " fields" : v]))); await saw(lap, "Account", 420); await pic(lap, "t11-account"); log("of the download"); complaints(lap);
}, lap);
await part("a name changed: the old address and the new", async () => {
  await lap.goto(APP + "/portfolio"); await expect(lap.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 }); await lap.getByRole("button", { name: "Share" }).first().click(); const sheet = lap.locator('[data-sheet="address"]'); say("the Share sheet:", (await sheet.innerText()).replace(/\s+/g, " ").slice(0, 300));
  await sheet.getByRole("button", { name: /^Change/ }).first().click(); await sheet.getByRole("textbox", { name: "Username" }).fill("alex-walks-new"); await expect(sheet.getByText("Available.")).toBeVisible({ timeout: 20_000 }); await sheet.getByRole("button", { name: /username$/i }).last().click(); await lap.waitForTimeout(3000);
  same("the name in the table", q(`select username from profiles where id='${idOf(S1)}'`), "alex-walks-new"); const v = await asVisitor(); say("the new address:", await status(v, "https://alex-walks-new.exhbt.co.uk/")); say("the old address:", await status(v, `https://${NAME}.exhbt.co.uk/`), v.url()); await v.context().close(); log("of the new name"); complaints(lap);
}, lap);
await part("the account deleted: nothing of theirs is left, and they can come back", async () => {
  const id = idOf(S1); await lap.goto(APP + "/account"); await expect(lap.locator('form[action="/api/account/delete"][data-ready=true]')).toBeAttached(); await lap.getByLabel("I understand this deletes everything.").check(); await lap.getByRole("button", { name: "Delete my account" }).click(); await lap.waitForTimeout(5000); await saw(lap, "after the deletion", 300); await pic(lap, "t12-deleted");
  const left = {}; for (const { table_name: t, column_name: c } of rows(`select table_name, column_name from information_schema.columns where table_schema='public' and column_name in ('user_id','owner_id','id','referrer_id','referred_id','invited_by') and data_type='uuid'`)) { const n = Number(q(`select count(*) from public.${t} where ${c}='${id}'`)); if (n) left[`${t}.${c}`] = n; }
  same("rows left", left, {}); same("files left", Number(q(`select count(*) from storage.objects where name like '%${id}%'`)), 0); same("the account", idOf(S1), ""); const v = await asVisitor(); same("their address now", await status(v, "https://alex-walks-new.exhbt.co.uk/"), 404); await v.context().close();
  await logIn(lap, S1, "/portfolio"); await expect(lap.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 }); await saw(lap, "back with the same address", 260); say("held", held(S1)); log("of the deletion"); complaints(lap);
}, lap);

const ph = await person("the second student's phone", PHONE);
await part("an account with a password, on a phone", async () => {
  await ph.goto(`${APP}/login/new?next=${encodeURIComponent("/portfolio")}`); await saw(ph, "Create an account", 300); await ph.getByLabel("Email address").fill(S2); await ph.getByLabel("Password", { exact: true }).fill("a-long-throwaway-1"); await ph.getByLabel("Confirm password").fill("a-long-throwaway-1"); await ph.getByRole("button", { name: "Create account" }).click(); await ph.waitForTimeout(2500); await saw(ph, "after Create account", 300);
  const m = await mailed(S2); say(`emailed: "${m.subject}"`); await ph.goto(m.link); await expect(ph.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 }); await saw(ph, "their exhbt", 400); await pic(ph, "p1-empty"); complaints(ph);
  await ph.goto(APP + "/account"); await ph.getByRole("button", { name: "Log out", exact: true }).click(); await ph.waitForURL(/\/login/);
  await ph.goto(APP + "/login?next=/portfolio"); await ph.getByLabel("Email or username").fill(S2); await ph.getByLabel("Password").fill("not-the-password"); await ph.getByRole("button", { name: "Log in" }).click(); await ph.waitForTimeout(2500); await saw(ph, "a wrong password", 260);
  await ph.getByLabel("Email or username").fill(S2); await ph.getByLabel("Password").fill("a-long-throwaway-1"); await ph.getByRole("button", { name: "Log in" }).click(); await expect(ph.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 }); say("logged in with the password:", ph.url()); log("of the password"); ph.heard.splice(0);
}, ph);
await part("a password forgotten and a new one set", async () => {
  await ph.goto(APP + "/account"); await ph.getByRole("button", { name: "Log out", exact: true }).click(); await ph.waitForURL(/\/login/); const had = mails(S2).length; await ph.goto(APP + "/login/reset"); await ph.locator("input[type=email]").fill(S2); await ph.locator("form button[type=submit]").first().click(); await ph.waitForTimeout(1500); await saw(ph, "asked for a new password", 260);
  const m = await mailed(S2, had + 1); say(`emailed: "${m.subject}"`); await ph.goto(m.link); await ph.waitForTimeout(1500); await saw(ph, "where the link goes", 260); const fields = ph.locator("input[type=password]"); for (let i = 0; i < (await fields.count()); i++) await fields.nth(i).fill("another-throwaway-2"); await ph.locator("form button[type=submit]").first().click(); await ph.waitForTimeout(3000); await saw(ph, "the new password saved", 260); log("of the new password"); complaints(ph);
}, ph);
await part("two projects by hand on a phone, one of each kind of leaving", async () => {
  await ph.goto(APP + "/exhbts/new?start=blank"); await ph.getByRole("button", { name: "Use the Case study layout" }).click(); await expect(ph.locator(PROJREADY)).toBeAttached({ timeout: 45_000 }); await typeIn(ph, PROJREADY, "title", "A project typed on a phone 📈"); const id = ph.url().match(/exhbts\/([0-9a-f-]{36})/)[1]; same("the title in the table", q(`select blocks->>'title' from exhbts where id='${id}'`), "A project typed on a phone 📈"); await pic(ph, "p2-phone-editor");
  await typeIn(ph, PROJREADY, "title", "Typed, then Back", { wait: false }); await ph.goBack(); await ph.waitForTimeout(3000); same("after the browser's Back", q(`select blocks->>'title' from exhbts where id='${id}'`), "Typed, then Back"); log("of the phone"); complaints(ph);
}, ph);
say("AI calls in all:", aiCalls().length); log("at the end"); await done();
