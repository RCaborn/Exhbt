// A sceptic's walk: job links that say when they were opened, asked to lie. Real build, real database, live's own addresses.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import https from "node:https";
import { APP, done, expect, idOf, LAPTOP, log, logIn, part, person, pic, q, rows, say, saw, server } from "./kit.mjs";
server("on");
const ME = "student-links@example.com", PLAIN = "plain@example.com", COL = "colleague@example.com", AT = "https://alex-opened.exhbt.co.uk";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 zzvisitor";
const REAL = { ...LAPTOP, userAgent: UA };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
execFileSync("npx", ["tsx", "zz-db/doc.ts"]);
const doc = readFileSync("/tmp/zz/doc.json", "utf8");
const human = (p) => p.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
const opened = (id) => Number(q(`select count(*) from events where name='job_link_opened' and props->>'linkId'='${id}'`));
const clear = () => q("delete from events where name='job_link_opened'");
const move = async (p) => { await p.mouse.move(200, 200); await p.mouse.move(300, 260); };
const read = async (p, url, opts) => { const r = await p.goto(url, opts); await p.waitForTimeout(700); await move(p); await p.waitForTimeout(3200); return r?.status(); };
let nth = 0;
const agent = new https.Agent({ keepAlive: true, maxSockets: 60, rejectUnauthorized: false });
function post({ body = JSON.stringify({ p: "/northgate" }), ip = `203.0.113.${++nth % 250}`, headers = {}, host = "app.exhbt.co.uk" } = {}) {
  const h = { host, origin: AT, "user-agent": UA, "sec-fetch-site": "same-site", "content-type": "text/plain;charset=UTF-8", "x-test-ip": ip, "content-length": Buffer.byteLength(body), ...headers };
  for (const k of Object.keys(h)) if (h[k] === undefined) delete h[k];
  return new Promise((ok) => { const t = Date.now(); const r = https.request({ host: "127.0.0.1", port: 8443, method: "POST", path: "/api/opened", headers: h, agent }, (x) => { x.resume(); x.on("end", () => ok([x.statusCode, Date.now() - t])); }); r.on("error", (e) => ok([e.code, Date.now() - t])); r.end(body); });
}
const admin = async (email, username, name, role) => {
  const id = idOf(email);
  q(`update profiles set username='${username}', name='${name}', role=${role ? "'exhbt_admin'" : "role"} where id='${id}'`);
  q(`insert into subscriptions (user_id, plan, status) values ('${id}','max','active')`);
  const x = q(`insert into exhbts (user_id, title, blocks, published_blocks, status, confirmed_at, public_slug, published_at) values ('${id}', 'A second till', $j$${doc}$j$, $j$${doc}$j$, 'published', now(), 'till-${username}', now()) returning id`);
  return { id, x };
};
const link = (id, x, company, slug, more = "live") => q(`insert into curated_links (user_id, name, company, role_title, collection_slug, slug_style, intro, exhbt_ids, ranking, job_listing_text, status) values ('${id}','${company} · Analyst','${company}','Analyst','${slug}','clean','','{${x}}','[{"exhbtId":"${x}","reason":""}]','','${more}') returning id`);
let me, A;

const lap = await person("the student", REAL); await human(lap);
await part("set up", async () => {
  await logIn(lap, ME, "/portfolio"); me = await admin(ME, "alex-opened", "Alex McNeil", true); A = link(me.id, me.x, "Northgate", "northgate");
  await lap.goto(`${APP}/admin/try`); await lap.getByRole("button", { name: /^Turn on job links that show/ }).click(); await expect(lap.getByRole("button", { name: /^Turn off job links that show/ })).toBeVisible();
}, lap);
const list = async (what, n = 420) => { await lap.goto(`${APP}/job-links/opened`); await saw(lap, what, n); };

await part("forged requests", async () => {
  const cases = {
    "as the page sends it": {},
    "no browser marks at all, curl with a browser's name": { headers: { "sec-fetch-site": undefined, "content-type": undefined } },
    "no origin": { headers: { origin: undefined } }, "origin null": { headers: { origin: "null" } }, "another site": { headers: { origin: "https://evil.example", "sec-fetch-site": undefined } },
    "another site, marked": { headers: { "sec-fetch-site": "cross-site" } }, "another person's address, this link's path": { headers: { origin: "https://plain-links.exhbt.co.uk" } },
    "http and a port": { headers: { origin: "http://alex-opened.exhbt.co.uk:9999" } }, "sent to www": { host: "www.exhbt.co.uk" }, "sent to the person's own address": { host: "alex-opened.exhbt.co.uk" },
    "path in capitals": { body: '{"p":"/NORTHGATE"}' }, "path of /p/": { body: '{"p":"/p/alex-opened/northgate"}' }, "the header DNT: 1": { headers: { dnt: "1" } }, "the header Sec-GPC: 1": { headers: { "sec-gpc": "1" } },
    "a CUBOT phone": { headers: { "user-agent": "Mozilla/5.0 (Linux; Android 13; CUBOT KINGKONG STAR) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36" } },
    "one megabyte": { body: '{"p":"/northgate"}' + " ".repeat(1_000_000) }, "one megabyte of path": { body: `{"p":"/${"n".repeat(1_000_000)}"}` },
  };
  for (const [n, c] of Object.entries(cases)) { clear(); const r = await post(c); await pause(500); say(`  ${n}: answered ${r[0]}, kept ${opened(A)}`); }
});
await part("a huge body", async () => {
  const mem = () => execFileSync("bash", ["-c", "ps -o rss= --ppid $(cat /tmp/zz/pid) -p $(cat /tmp/zz/pid) | sort -n | tail -1"], { encoding: "utf8" }).trim();
  const before = mem(); let peak = 0; const watch = setInterval(() => (peak = Math.max(peak, Number(mem()))), 100);
  const r = await post({ body: "x".repeat(95_000_000) }); clearInterval(watch); say(`  95 MB answered ${r}, memory in KB before ${before}, most ${peak}`);
});
await part("a thousand in a minute", async () => {
  clear(); const t = Date.now(); let r = []; for (let i = 0; i < 20; i++) r.push(...(await Promise.all(Array.from({ length: 50 }, () => post({ ip: "192.0.2.1" }))))); await pause(1500);
  say(`  one connection: ${Date.now() - t} ms, answers ${[...new Set(r.map((x) => x[0]))]}, rows ${opened(A)}`);
  clear(); const u = Date.now(); r = []; for (let i = 0; i < 20; i++) r.push(...(await Promise.all(Array.from({ length: 50 }, (_, k) => post({ ip: `10.1.${i}.${k}` }))))); await pause(3000);
  say(`  a thousand connections: ${Date.now() - u} ms, answers ${[...new Set(r.map((x) => x[0]))]}, rows ${opened(A)}`);
  await list("after that", 200);
  clear(); q(`insert into events (user_id,name,props,created_at) select '${me.id}','job_link_opened',jsonb_build_object('linkId','${A}'), now() - (g * interval '31 minutes') from generate_series(1,48) g`); await list("one forged opening each half hour for a day", 200);
});
await part("two people within half an hour, and a colleague's admin account", async () => {
  clear(); const a = await person("employer one", REAL), b = await person("employer two", REAL); await human(a); await human(b);
  await read(a, `${AT}/northgate`); await read(b, `${AT}/northgate`); await pause(800); say("  two people, minutes apart: rows", opened(A)); await list("two people", 200);
  clear(); const c = await person("the colleague", REAL); await human(c); await logIn(c, COL, "/portfolio"); q(`update profiles set role='exhbt_admin' where id='${idOf(COL)}'`);
  await read(c, `${AT}/northgate`); await pause(800); say("  a colleague's admin account, logged in: rows", opened(A));
  await a.context().close(); await b.context().close(); await c.context().close();
});
await part("the page changes under a reader", async () => {
  const open = async () => { const p = await person("a reader", REAL); await human(p); p.sent = 0; p.context().on("request", (r) => r.url().includes("/api/opened") && p.sent++); await p.goto(`${AT}/northgate`); await p.waitForTimeout(600); return p; };
  const on = async (p) => { await move(p); await p.waitForTimeout(3000); const n = p.sent; await p.context().close(); return n; };
  clear(); let p = await open(); q(`update curated_links set status='off' where id='${A}'`); let n = await on(p); say(`  turned off while open: sent ${n}, kept ${opened(A)}`); await list("off", 260); q(`update curated_links set status='live' where id='${A}'`);
  clear(); p = await open(); q(`update curated_links set collection_slug='northgate-x7' where id='${A}'`); n = await on(p); say(`  address changed while open: sent ${n}, kept ${opened(A)}`); q(`update curated_links set collection_slug='northgate' where id='${A}'`);
  clear(); p = await open(); q(`update curated_links set collection_slug='old-one' where id='${A}'`); const B = link(me.id, me.x, "Northgate", "northgate"); n = await on(p); say(`  another link took its address while open: sent ${n}, kept for the one they were reading ${opened(A)}, for the other ${opened(B)}`); q(`delete from curated_links where id='${B}'`); q(`update curated_links set collection_slug='northgate' where id='${A}'`);
  clear(); p = await open(); q(`update subscriptions set status='canceled' where user_id='${me.id}'`); n = await on(p); say(`  plan ended while open: sent ${n}, kept ${opened(A)}`);
  p = await person("a late reader", REAL); say("  its page once the plan has ended:", (await p.goto(`${AT}/northgate`)).status()); await p.context().close(); await list("plan ended", 300); q(`update subscriptions set status='active' where user_id='${me.id}'`);
  clear(); p = await open(); q(`update profiles set username='alex-moved' where id='${me.id}'`); q(`insert into username_redirects (old_username, user_id, expires_at) values ('alex-opened','${me.id}', now() + interval '30 days')`); n = await on(p); say(`  the person's own address changed while open: sent ${n}, kept ${opened(A)}`);
  p = await person("by the old address", REAL); await human(p); await read(p, `${AT}/northgate`); await pause(700); say(`  by the old address: at ${p.url()}, kept ${opened(A)}`); await p.context().close();
  q(`delete from username_redirects`); q(`update profiles set username='alex-opened' where id='${me.id}'`);
});
await part("names", async () => {
  const p = await person("reads the line", REAL);
  for (const name of ["Sam McNeil", "Dr Alex McNeil", "", "   ", "李 小龙", "J. R. Smith", "Alexandria-Wilhelmina Featherstonehaugh-Cholmondeley"]) { q(`update profiles set name=$n$${name}$n$ where id='${me.id}'`); await p.goto(`${AT}/northgate`); say(`  "${name}":`, await p.locator("[data-counted]").allInnerTexts()); }
  q(`update profiles set name='Alex McNeil' where id='${me.id}'`); await p.context().close();
});
await part("what the heading says of links nobody pressed Copy link on", async () => {
  clear(); q("delete from events where name='job_link_copied'"); const B = link(me.id, me.x, "Harbour", "harbour"), C = link(me.id, me.x, "Leeds", "leeds");
  const p = await person("an employer again", REAL); await human(p); await read(p, `${AT}/northgate`); await read(p, `${AT}/harbour`); await pause(800); say("  copies kept:", q("select count(*) from events where name='job_link_copied'")); await list("two opened, none copied", 600); await pic(lap, "heading");
  q(`delete from curated_links where id in ('${B}','${C}')`); await p.context().close();
});
await part("what is kept of the visitor", async () => {
  clear(); q("delete from events where name='page_view'"); const p = await person("a visitor to look for", REAL, { ip: "198.18.77.66" }); await human(p);
  await p.route("https://mail.example-employer.co.uk/**", (r) => r.fulfill({ contentType: "text/html", body: `<a href="${AT}/northgate">see</a>` })); await p.goto("https://mail.example-employer.co.uk/inbox"); await p.getByText("see").click(); await p.waitForTimeout(900); await move(p); await p.waitForTimeout(3500);
  say("  the two rows:", rows("select name, user_id is not null as owned, props, created_at from events where name in ('page_view','job_link_opened') order by id"));
  const dump = execFileSync("bash", ["-c", `pg_dump "$DB_URL" --data-only 2>/dev/null > /tmp/zz/dump.sql || docker exec $(docker ps -qf name=supabase_db) pg_dump -U postgres --data-only postgres > /tmp/zz/dump.sql 2>/dev/null; wc -c < /tmp/zz/dump.sql; grep -c "198.18.77.66" /tmp/zz/dump.sql; grep -c zzvisitor /tmp/zz/dump.sql; grep -n "zzvisitor" /tmp/zz/dump.sql | cut -c1-160 | head -5; grep -n "^COPY.*sessions\\|^COPY.*audit" /tmp/zz/dump.sql | cut -c1-90; true`], { encoding: "utf8" }).trim().split("\n"); say("  the whole database: bytes, lines with the address, lines with the browser:", dump);
  say("  the server's own log, lines with the address or the browser:", execFileSync("bash", ["-c", "grep -c '198.18.77.66\\|zzvisitor' /tmp/zz/server.log; true"], { encoding: "utf8" }).trim());
  await p.context().close();
});
await part("the download", async () => {
  const d = await lap.evaluate(() => fetch("/api/account/export").then((r) => r.json())).catch(async () => { await lap.goto(`${APP}/account`); return lap.evaluate(() => fetch("/api/account/export").then((r) => r.json())); });
  say("  its opened, copied and began rows:", d.usageEvents.filter((e) => /job_link_(opened|copied|times)/.test(e.name))); say("  its links:", d.curatedLinks.map((l) => ({ id: l.id, name: l.name })));
});
await part("a page that isn't counted sends nothing", async () => {
  const s = await person("a student who is no admin", REAL); await human(s); await logIn(s, PLAIN, "/portfolio"); const u = await admin(PLAIN, "plain-links", "Pat Plain", false); const L = link(u.id, u.x, "Northgate", "northgate");
  const p = await person("their employer", REAL); await human(p); const asked = []; p.context().on("request", (r) => asked.push(r.url())); await read(p, "https://plain-links.exhbt.co.uk/northgate"); await p.waitForTimeout(8000);
  const html = await p.content(); say("  asked for:", asked.filter((x) => /opened/.test(x)), "of", asked.length, "requests; the line:", await p.locator("[data-counted]").count(), "; the word opened in the page:", (html.match(/opened/gi) ?? []).length, "; everything not a file:", asked.filter((x) => !/_next|woff|png|svg|storage/.test(x)));
  const r = await post({ headers: { origin: "https://plain-links.exhbt.co.uk" } }); await pause(600); say(`  and a forged request for it: ${r[0]}, kept ${opened(L)}`);
  await s.goto(`${APP}/job-links/opened`); say("  their page of links:", s.url(), await s.title());
  // On for everyone, off for a while, and on again.
  process.env.EXHBT_OPENED = "on"; server("on"); await s.goto(`${APP}/job-links/opened`); await saw(s, "on for everyone", 200); await pause(500); const M = link(u.id, u.x, "Harbour", "harbour");
  process.env.EXHBT_OPENED = ""; server("on"); await read(p, "https://plain-links.exhbt.co.uk/harbour"); await pause(500); say("  opened while it was off: views", q(`select view_count from curated_links where id='${M}'`), "kept", opened(M));
  process.env.EXHBT_OPENED = "on"; server("on"); await s.goto(`${APP}/job-links/opened`); await saw(s, "on again", 420); process.env.EXHBT_OPENED = ""; server("on");
});
await part("deleted while it is being opened", async () => {
  const stream = async (path, ms, origin = AT) => { const end = Date.now() + ms; const go = async () => { while (Date.now() < end) await post({ body: JSON.stringify({ p: path }), ip: `10.9.${(nth++ >> 8) & 255}.${nth & 255}`, headers: { origin } }); }; await Promise.all(Array.from({ length: 12 }, go)); };
  let left = 0; for (let i = 0; i < 4; i++) { const B = link(me.id, me.x, "Gone", `gone-${i}`); await lap.goto(`${APP}/job-links/${B}`); await lap.getByRole("button", { name: /^Delete the link/ }).click(); const s = stream(`/gone-${i}`, 2500); await pause(300 + i * 40); await lap.getByRole("button", { name: "Yes, delete" }).click(); await s; await lap.waitForTimeout(1500); const n = opened(B); left += n; say(`  link ${i}: there ${q(`select count(*) from curated_links where id='${B}'`)}, rows left ${n}`); }
  clear(); q(`insert into events (user_id,name,props,created_at) values ('${me.id}','job_link_opened',jsonb_build_object('linkId','${A}'), now() - interval '364 days'),('${me.id}','job_link_opened',jsonb_build_object('linkId','${A}'), now() - interval '366 days')`); await list("one 364 days old, one 366", 260); say("  still in the database before anybody opens anything:", opened(A));
  await lap.goto(`${APP}/account`); await expect(lap.locator('form[action="/api/account/delete"][data-ready=true]')).toBeAttached(); await lap.getByLabel("I understand this deletes everything.").check();
  const s = stream("/northgate", 6000); await pause(200); await lap.locator('form[action="/api/account/delete"] button[type=submit]').click(); await s; await lap.waitForTimeout(5000);
  say("  the account:", idOf(ME) || "gone", "; rows of theirs left:", rows(`select name, user_id, props from events where name like 'job_link_%' and (user_id is null or user_id='${me.id}') or props->>'linkId'='${A}' limit 12`));
  log("at the end");
}, lap);
await done(); say("walked");
