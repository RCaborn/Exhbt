import { chromium, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
export { expect };
const Z = process.env.ZZ;
export const APP = "https://app.exhbt.co.uk", WWW = "https://www.exhbt.co.uk";
export const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1" };
export const LAPTOP = { viewport: { width: 1280, height: 800 } };
export const PDF = process.cwd() + "/e2e/fixtures/report-with-chart.pdf";
const t0 = Date.now();
export const say = (...a) => console.log(`DB| ${String(Math.round((Date.now() - t0) / 1000)).padStart(4)}s`, ...a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))));
export const fault = (...a) => say("FAULT", ...a);

/* The database, and the site's own log. */
export const q = (sql) => { const out = execFileSync("psql", [process.env.DB_URL, "-qAtc", sql], { encoding: "utf8" }).trim(); return out; };
export const rows = (sql) => JSON.parse(q(`select coalesce(json_agg(x), '[]') from (${sql}) x`));
export const idOf = (email) => q(`select id from auth.users where email = '${email}'`);
/** Every row and stored file of one person, short. */
export function held(email, id = idOf(email)) {
  if (!id) return `no account for ${email}`;
  const p = rows(`select username, name, headline, bio, role, plan, photo_file_id is not null as photo, portfolio_theme as theme, portfolio_layout->'aim' as aim, portfolio_layout->'tiles'->'education'->'lines' as studies from profiles where id='${id}'`)[0];
  const x = rows(`select id, left(title,60) as title, status, public_slug as slug, position, blocks->>'format' as format, jsonb_array_length(coalesce(blocks->'sections','[]')) as sections, published_blocks is not null as live from exhbts where user_id='${id}' order by created_at`);
  const f = rows(`select f.id, kind, bucket, mime, bytes, exhbt_id, (select count(*) from storage.objects o where o.bucket_id=f.bucket and o.name=f.path) as stored from exhbt_files f where user_id='${id}' order by created_at`);
  const objects = q(`select count(*) from storage.objects where name like '%${id}%'`);
  const e = rows(`select name, count(*) as n from events where user_id='${id}' group by name order by name`).map((r) => `${r.name}:${r.n}`).join(" ");
  const ai = rows(`select step, count(*) as n from ai_call_logs where user_id='${id}' group by step order by step`).map((r) => `${r.step}:${r.n}`).join(" ");
  return { profile: p, projects: x.map((r) => ({ ...r, id: r.id.slice(0, 8) })), files: f.map((r) => `${r.kind} ${r.mime} ${r.bytes}b in ${r.bucket} ${r.exhbt_id ? "of " + r.exhbt_id.slice(0, 8) : "of no project"} stored:${r.stored}`), objects, events: e, ai };
}
let read = 0;
const QUIET = /^\s*$|▲ Next\.js|- (Local|Network):|✓ (Starting|Ready)|^AI \w+ ok /;
/** What the server has logged since the last time this was asked. */
export function log(when, { ok } = {}) {
  const f = Z + "/server.log"; const all = existsSync(f) ? readFileSync(f, "utf8") : ""; const fresh = all.slice(read); read = all.length;
  const lines = fresh.split("\n").filter((l) => !QUIET.test(l) && !(ok && ok.test(l)));
  say(`log ${when}:`, lines.length ? `${lines.length} lines` : "nothing");
  for (const l of lines.slice(0, 25)) say("  |", l.slice(0, 330));
}
export const server = (start = "") => { say(`starting the site${start ? ` with EXHBT_START=${start}` : ", EXHBT_START not set"}`); execFileSync("bash", ["zz-db/server.sh", start], { stdio: "inherit" }); log("at the start"); };
export const tell = (what) => writeFileSync(Z + "/control.json", JSON.stringify(what));
export const aiCalls = (since = 0) => (existsSync(Z + "/ai.jsonl") ? readFileSync(Z + "/ai.jsonl", "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []).filter((c) => c.at >= since);
export const mails = (to) => (existsSync(Z + "/mail.jsonl") ? readFileSync(Z + "/mail.jsonl", "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []).filter((m) => !to || m.to.includes(to));
/** The newest email to somebody, once there are `n`: its subject and the log-in address in it. */
export async function mailed(to, n = 1) {
  for (let i = 0; i < 60; i++) { const m = mails(to); if (m.length >= n) { const last = m.at(-1); return { ...last, link: last.text.match(/https:\/\/\S+\/auth\/confirm\?\S+/)?.[0] }; } await new Promise((r) => setTimeout(r, 500)); }
  throw new Error(`no email ${n} to ${to}`);
}

/* The browser. */
let browser; let ip = 10;
export async function person(name, size = LAPTOP, opts = {}) {
  browser ??= await chromium.launch({ args: ["--ignore-certificate-errors", "--host-resolver-rules=MAP *.exhbt.co.uk 127.0.0.1:8443, MAP exhbt.co.uk 127.0.0.1:8443, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"] });
  const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "en-GB", timezoneId: "Europe/London", acceptDownloads: true, extraHTTPHeaders: { "x-test-ip": opts.ip ?? `198.51.100.${ip++}` }, ...size });
  context.setDefaultTimeout(30_000);
  const heard = [];
  context.on("page", (p) => watch(p, heard, name));
  const page = await context.newPage();
  return Object.assign(page, { heard, who: name });
}
function watch(p, heard, name) {
  p.on("pageerror", (e) => heard.push(`${name} PAGE ERROR ${(e.stack ?? e.message).slice(0, 400)}`));
  p.on("console", (m) => ["error"].includes(m.type()) && heard.push(`${name} console: ${m.text().slice(0, 300)} ${m.location().url.slice(0, 120)}`));
  p.on("response", (r) => r.status() >= 400 && heard.push(`${name} ${r.status()} ${r.request().method()} ${r.url().slice(0, 160)}`));
  p.on("requestfailed", (r) => !/ERR_ABORTED/.test(r.failure()?.errorText ?? "") && heard.push(`${name} failed ${r.method()} ${r.url().slice(0, 160)} ${r.failure()?.errorText}`));
}
/** What this browser complained of since the last time. */
export function complaints(page, when = "") { const h = page.heard.splice(0); say(`${page.who}'s browser${when ? ` ${when}` : ""}:`, h.length ? `${h.length} complaints` : "no complaint"); for (const l of h.slice(0, 20)) say("  !", l); }
export const done = async () => { await browser?.close(); };
/** A picture, sent home in the log. */
export async function pic(page, name) {
  try {
    const b = (await page.screenshot({ type: "jpeg", quality: 50, scale: "css", timeout: 15_000 })).toString("base64"); const size = 6000; const n = Math.ceil(b.length / size);
    for (let i = 0; i < n; i++) console.log(`IMG|${name}|${i}|${n}|${b.slice(i * size, (i + 1) * size)}`);
  } catch (e) { say("no picture of", name, String(e).slice(0, 100)); }
}
const squash = (s) => s.replace(/\s+/g, " ").trim();
/** What the person reads now: the start's sheet, or the page's main part. */
export async function saw(page, what, n = 330) {
  const text = await page.evaluate(() => (document.querySelector(".start-sheet") ?? document.querySelector("#main") ?? document.body)?.innerText ?? "").catch((e) => String(e));
  say(`${page.who} sees [${what}]`, page.url().replace(APP, "").slice(0, 90), "»", squash(text).slice(0, n));
}
/** One part of a walk. A part that breaks is said, with a picture, and the walk goes on. */
export async function part(name, f, page) {
  say(`-- ${name}`);
  try { await f(); return true; } catch (e) {
    fault(`the part "${name}" broke:`, squash(String(e?.message ?? e).replace(/\u001b\[[0-9;]*m/g, "")).slice(0, 600));
    if (page) { await saw(page, "where it broke", 600); await pic(page, "broke-" + name.replace(/[^a-z0-9]+/gi, "-").slice(0, 50)); complaints(page, "as it broke"); }
    log("as it broke"); return false;
  }
}

/* The site. */
/** An account by "Email me a link" on Log in, or a log-in to one that is there. */
export async function logIn(page, email, next = "") {
  const had = mails(email).length;
  await page.goto(`${APP}/login/link${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("form button[type=submit]").first().click();
  const m = await mailed(email, had + 1);
  await page.goto(m.link);
  await page.waitForLoadState("load");
  return m;
}
export const SHEET = "#start-q"; export const go = (page) => page.locator(".start-go");
export const asks = (page, q, timeout = 30_000) => expect(page.locator(SHEET)).toHaveText(q, { timeout });
/** The start from its first question to its account, or past it when they are signed in already. */
export async function answers(page, { name, heading = "data", subject = "Physics", file = PDF, link, pics }) {
  await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 30_000 });
  if (await page.locator("#start-name").isVisible().catch(() => false)) {
    if (name) await page.locator("#start-name").fill(name);
    if (pics) await pic(page, pics + "-1-name");
    await go(page).click();
  }
  await asks(page, "Where are you heading?"); await page.locator(`[data-choice=heading-${heading}]`).click(); if (pics) await pic(page, pics + "-2-heading"); await go(page).click();
  await asks(page, /What are you studying|What did you study/); 
  if (subject) { await page.locator("#start-subject").fill(subject); await page.keyboard.press("Tab"); await page.locator("[data-choice^=year-]").first().click(); if (pics) await pic(page, pics + "-3-studying"); await go(page).click(); }
  else await page.locator("button:visible", { hasText: /not studying|finished|I’m not/i }).first().click();
  await work(page, file, pics);
  if (link) await chooseLink(page, link, pics);
}
export async function work(page, file, pics) {
  await asks(page, "Add one piece of work");
  if (file) {
    await page.locator("input[data-pick=file]").setInputFiles(file);
    await expect(page.locator(".start-file").first()).toHaveAttribute("data-status", "ready", { timeout: 60_000 });
    if (pics) await pic(page, pics + "-4-work");
    await go(page).click();
  } else await page.getByRole("button", { name: "I’ll add work later" }).click();
}
export async function chooseLink(page, link, pics) {
  await asks(page, /link/i); await saw(page, "the link question", 200);
  await page.locator("#start-link").fill(link);
  await expect(page.locator("#start-link-said")).toContainText(/Nobody has it|Carry on|yours/, { timeout: 20_000 });
  if (pics) await pic(page, pics + "-5-link");
  await go(page).click();
}
export const finished = (page, timeout = 90_000) => expect(page.getByRole("heading", { name: /^(Here’s your exhbt|Your exhbt has a start)/ })).toBeVisible({ timeout });
/** Sends the emailed link from the start's account screen, and gives it back. */
export async function email(page, address) {
  const had = mails(address).length;
  await page.locator("#start-email").fill(address); await go(page).click();
  await asks(page, "Open the link we emailed you"); const m = await mailed(address, had + 1);
  say(`emailed: "${m.subject}" from ${m.from}, link ${m.link.replace(/token_hash=[^&]+/, "token_hash=…").replace(/pass%3D[^&]+/, "pass%3D…")}`); return m;
}
export const HOMEREADY = '[data-editor="portfolio"][data-ready="true"]', PROJREADY = '[data-editor="page"][data-ready="true"]';
/** Types in a field of an editor and waits for its Saved. */
export async function typeIn(page, root, path, words, { wait = true } = {}) {
  const f = page.locator(`${root} [data-path="${path}"]`).first(); await f.scrollIntoViewIfNeeded(); await f.click({ position: { x: 10, y: 8 } });
  const into = page.locator(`${root} [data-path="${path}"]:is(textarea,input,[role=textbox]), ${root} [data-path="${path}"] textarea, ${root} [data-path="${path}"] .ProseMirror`).first();
  await into.click({ position: { x: 10, y: 8 } }); await page.keyboard.press("ControlOrMeta+A"); await page.keyboard.press("Backspace"); await page.keyboard.type(words);
  if (!wait) return;
  if (await page.locator("header[data-topbar]").count()) { await page.waitForTimeout(1200); await expect(page.locator("header[data-topbar] .xe-save").first()).toHaveText("Saved", { timeout: 20_000 }); }
  else await expect(page.locator(`${root} [data-save]`).first()).toHaveAttribute("data-save", "saved", { timeout: 20_000 });
}
/**
 * The publish sheet, answered: each thing to fix is gone to with "Show me" and put right (a box is ticked, an empty field
 * written in), every number is said to be right, the draft is said to be read, and the last box is ticked. Then `name`.
 */
export async function publishAll(page, name = "Publish", words = "Measured over six weeks in two practices.") {
  const pub = page.locator("dialog[data-sheet=publish]");
  const reopen = async () => { await page.locator("header[data-topbar]").getByRole("button", { name: /^(Review|Publish)/ }).first().click(); await expect(pub).toBeVisible(); await page.waitForTimeout(400); };
  if (!(await pub.isVisible().catch(() => false))) await reopen();
  for (let i = 0; i < 14; i++) {
    const text = (await pub.innerText()).replace(/\s+/g, " "); if (!/things? to fix before/.test(text)) break;
    await pub.getByRole("button", { name: "Show me", exact: true }).first().click(); await page.waitForTimeout(1000);
    const at = await page.evaluate(() => { const e = document.activeElement; return { path: e?.closest("[data-path]")?.getAttribute("data-path") ?? null, tag: e?.tagName, type: e?.getAttribute("type"), label: e?.getAttribute("aria-label") ?? e?.getAttribute("placeholder"), has: (e?.value ?? e?.textContent ?? "").slice(0, 60) }; });
    say(`  to fix, ${i + 1}: the cursor goes to`, at);
    if (at.type === "checkbox") await page.keyboard.press("Space"); else if (/TEXTAREA|INPUT/.test(at.tag ?? "") || at.tag === "DIV") { if (!at.has) await page.keyboard.type(words); else { say("  it has words already, so it is left:", at.has); break; } }
    await page.waitForTimeout(1200); await expect(page.locator("header[data-topbar] .xe-save").first()).toHaveText("Saved", { timeout: 20_000 }); await reopen();
  }
  let ticks = 0;
  for (; ticks < 60; ticks++) { const ok = pub.locator("[data-check-row] .check-actions button").first(); if (!(await ok.isVisible().catch(() => false))) break; await ok.click(); await page.waitForTimeout(150); }
  say("  numbers and lines answered:", ticks);
  const agree = pub.getByLabel("This is my work, and the numbers are true"); await agree.check();
  const press = pub.getByRole("button", { name, exact: true });
  if (!(await press.isEnabled())) { fault("the button to publish can't be pressed:", (await pub.innerText()).replace(/\s+/g, " ").slice(0, 900)); return false; }
  await press.click(); return true;
}
