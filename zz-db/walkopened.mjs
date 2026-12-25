// Job links that show when they've been opened (decision 0059), on the site built as live is, at its own addresses, on a real
// database: an admin's link opened by an employer and by its owner; copied; old times cleared; the link and the account gone.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { APP, done, expect, fault, idOf, LAPTOP, log, logIn, part, person, pic, q, rows, say, saw, server, complaints } from "./kit.mjs";

server("on");
const ME = "student-links@example.com", OTHER = "other-student@example.com", AT = "https://alex-opened.exhbt.co.uk";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const REAL = { ...LAPTOP, userAgent: UA };
const same = (what, got, want) => (JSON.stringify(got) === JSON.stringify(want) ? say(`ok ${what}: ${JSON.stringify(got)}`) : fault(what, "is", got, "and should be", want));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
execFileSync("npx", ["tsx", "zz-db/doc.ts"]);
const doc = readFileSync("/tmp/zz/doc.json", "utf8");
const asPerson = (p) => p.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
const opened = (id) => Number(q(`select count(*) from events where name='job_link_opened' and props->>'linkId'='${id}'`));
const earlier = () => q("update events set created_at = now() - interval '2 hours' where name='job_link_opened' and created_at > now() - interval '1 day'");
const look = async (p, url) => {
  const r = await p.goto(url);
  await p.waitForTimeout(900);
  await p.mouse.move(200, 200);
  await p.mouse.move(300, 260);
  await p.waitForTimeout(3500);
  return r?.status();
};
let link = "";

const lap = await person("the student's laptop", REAL);
await asPerson(lap);
const post = [];
lap.context().on("request", (r) => r.url().includes("/api/opened") && post.push(r));

await part("an admin with a live job link", async () => {
  await logIn(lap, ME, "/portfolio");
  const id = idOf(ME);
  q(`update profiles set username='alex-opened', name='Alex McNeil', role='exhbt_admin' where id='${id}'`);
  q(`insert into subscriptions (user_id, plan, status) values ('${id}','max','active')`);
  const x = q(`insert into exhbts (user_id, title, blocks, published_blocks, status, confirmed_at, public_slug, published_at) values ('${id}', 'A second till', $j$${doc}$j$, $j$${doc}$j$, 'published', now(), 'a-second-till', now()) returning id`);
  link = q(`insert into curated_links (user_id, name, company, role_title, collection_slug, slug_style, intro, exhbt_ids, ranking, job_listing_text, status) values ('${id}','Northgate · Analyst','Northgate','Analyst','northgate','clean','','{${x}}','[{"exhbtId":"${x}","reason":""}]','','live') returning id`);
  say("cookies on the app:", (await lap.context().cookies(APP)).map((c) => `${c.name} ${c.sameSite} ${c.domain}`));
  log("so far");
}, lap);

const boss = await person("an employer", REAL);
await asPerson(boss);
const sent = [];
boss.context().on("request", (r) => r.url().includes("/api/opened") && sent.push(r));

await part("an employer opens it", async () => {
  same("its page", await look(boss, `${AT}/northgate`), 200);
  same("the line", await boss.locator("[data-counted]").innerText(), "Alex can see when this page is opened, but not who opened it.");
  same("it went to", sent.map((r) => `${r.method()} ${r.url()}`), [`POST ${APP}/api/opened`]);
  const h = await sent[0].allHeaders();
  say("its headers:", { origin: h.origin, site: h["sec-fetch-site"], cookie: h.cookie ?? "none", type: h["content-type"], referer: h.referer });
  await pause(1500);
  same("openings kept", opened(link), 1);
  say("the row:", rows("select name, user_id is not null as owned, props from events where name='job_link_opened'"));
  same("cookies in the employer's browser", (await boss.context().cookies()).length, 0);
  await pic(boss, "employer");
}, boss);

await part("the owner opens it, logged in to the app in the same browser", async () => {
  earlier();
  same("its page", await look(lap, `${AT}/northgate`), 200);
  same("it asked", post.length, 1);
  const h = await post[0].allHeaders();
  same("the log-in cookie came along", /sb-[^=]+-auth-token/.test(h.cookie ?? ""), true);
  same("from the page's own host", [h.origin, h["sec-fetch-site"]], [AT, "same-site"]);
  await pause(1500);
  same("openings kept", opened(link), 1);
}, lap);

await part("somebody else who is logged in counts as an employer", async () => {
  const two = await person("another student", REAL);
  await asPerson(two);
  await logIn(two, OTHER, "/portfolio");
  await look(two, `${AT}/northgate`);
  await pause(1500);
  same("openings kept", opened(link), 2);
}, boss);

await part("the student sees it", async () => {
  same("before it is turned on", (await lap.goto(`${APP}/job-links/opened`))?.status(), 404);
  await lap.goto(`${APP}/admin/try`);
  await lap.getByRole("button", { name: /^Turn on job links that show/ }).click();
  await expect(lap.getByRole("button", { name: /^Turn off job links that show/ })).toBeVisible();
  await lap.goto(`${APP}/job-links/opened`);
  await saw(lap, "their links", 500);
  await pic(lap, "links");
  await lap.goto(`${APP}/portfolio?open=job-links`);
  await lap.waitForTimeout(3000);
  await saw(lap, "the editor", 300);
  await pic(lap, "menu");
  await lap.goto(`${APP}/job-links/${link}`);
  await expect(lap.locator("[data-opened]")).toContainText("Opened");
  say("its own page:", (await lap.locator("[data-opened]").innerText()).split("\n")[0]);
  same("when we began is kept once", q("select count(*) from events where name='job_link_times_began'"), "1");
  complaints(lap, "so far");
}, lap);

await part("Copy link is kept, once a day", async () => {
  await lap.goto(`${APP}/portfolio`);
  await expect(lap.locator('[data-editor="portfolio"][data-ready="true"]')).toBeAttached({ timeout: 45_000 });
  await lap.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await lap.getByRole("button", { name: /^Northgate/ }).first().click();
  for (let i = 0; i < 2; i++) {
    await lap.getByRole("button", { name: "Copy link" }).first().click();
    await lap.waitForTimeout(3500);
  }
  same("copies kept", q(`select count(*) from events where name='job_link_copied' and props->>'linkId'='${link}'`), "1");
}, lap);

await part("logged out, the owner's own look counts", async () => {
  await lap.context().clearCookies();
  earlier();
  await look(lap, `${AT}/northgate`);
  await pause(1500);
  same("openings kept", opened(link), 3);
}, lap);

await part("a time goes after a year", async () => {
  const id = idOf(ME);
  q(`insert into events (user_id, name, props, created_at) select '${id}', n, jsonb_build_object('linkId','${link}'), now() - interval '366 days' from unnest(array['job_link_opened','job_link_copied']) n`);
  q(`insert into events (user_id, name, props, created_at) values ('${id}', 'signup_completed', '{}', now() - interval '400 days')`);
  earlier();
  await look(boss, `${AT}/northgate`);
  await pause(1500);
  same("older than a year", q("select count(*) from events where name in ('job_link_opened','job_link_copied') and created_at < now() - interval '365 days'"), "0");
  same("another kind of the same age stays", q("select count(*) from events where name='signup_completed' and created_at < now() - interval '365 days'"), "1");
}, boss);

await part("the link goes, and its times with it; then the account", async () => {
  const other = q(`insert into curated_links (user_id, name, company, role_title, collection_slug, slug_style, intro, exhbt_ids, ranking, job_listing_text, status) select user_id, name, 'Second', role_title, 'second', slug_style, intro, exhbt_ids, ranking, '', 'live' from curated_links where id='${link}' returning id`);
  await look(boss, `${AT}/second`);
  await pause(1500);
  same("the second link's openings", opened(other), 1);
  await logIn(lap, ME, "/portfolio");
  await lap.goto(`${APP}/job-links/${link}`);
  await lap.getByRole("button", { name: /^Delete the link/ }).click();
  await lap.getByRole("button", { name: "Yes, delete" }).click();
  await lap.waitForURL(/\/portfolio/);
  await pause(800);
  same("times of the first link", q(`select count(*) from events where props->>'linkId'='${link}'`), "0");
  same("and the second's stay", opened(other), 1);
  await lap.goto(`${APP}/account`);
  await expect(lap.locator('form[action="/api/account/delete"][data-ready=true]')).toBeAttached();
  await lap.getByLabel("I understand this deletes everything.").check();
  await lap.locator('form[action="/api/account/delete"] button[type=submit]').click();
  await lap.waitForTimeout(8000);
  same("the account", idOf(ME), "");
  same("any opening or copy left", q("select count(*) from events where name in ('job_link_opened','job_link_copied')"), "0");
  log("at the end");
  complaints(lap, "at the end");
}, lap);

await done();
say("walked");
