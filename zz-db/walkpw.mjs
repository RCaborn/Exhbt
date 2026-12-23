// Every way a password chosen at sign-up is kept, tried on the site as live runs it, with a real log-in service.
import { APP, PHONE, LAPTOP, complaints, done, expect, fault, log, mailed, mails, part, person, pic, q, saw, say, server } from "./kit.mjs";
const P = "a-long-throwaway-1", N = "another-throwaway-2";
const settle = (page) => page.waitForTimeout(400);
const pw = (e) => q(`select case when coalesce(encrypted_password,'')='' then 'NO PASSWORD' else 'has a password' end || ', confirmed ' || (email_confirmed_at is not null) from auth.users where email='${e}'`) || "no account";
const at = (page) => page.url().replace(APP, "").replace(/token_hash=[^&]+/, "token_hash=…");
async function signUp(page, email, next = "/account") {
  await page.goto(`${APP}/login/new?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email address").fill(email); await page.getByLabel("Password", { exact: true }).fill(P); await page.getByLabel("Confirm password").fill(P);
  await page.getByRole("button", { name: "Create account" }).click(); await page.waitForURL(/\/check-email\?/);
  const m = await mailed(email, 1); say(`${email}: signed up, at ${at(page)}; emailed "${m.subject}", type ${new URL(m.link).searchParams.get("type")}; ${pw(email)}`); return m;
}
async function open(page, m, email, what) { await page.goto(m.link); await page.waitForLoadState("load"); await settle(page); say(`${email}: opened ${what}: at ${at(page)}; ${pw(email)}`); }
async function logOut(page) { await page.goto(APP + "/account"); await page.getByRole("button", { name: "Log out", exact: true }).click(); await page.waitForURL(/\/login/); }
/** Types an email and a password on Log in. Gives "in" or what the page says. */
async function logIn(page, email, password) {
  await page.goto(APP + "/login?next=/account"); await expect(page.locator("form[data-ready]")).toBeAttached();
  await page.getByLabel("Email or username").fill(email); await page.getByLabel("Password").fill(password); await page.getByRole("button", { name: "Log in" }).click();
  const notice = page.locator("#main").getByRole("alert"); const inside = page.getByRole("heading", { level: 1, name: "Account", exact: true });
  await expect(notice.or(inside).first()).toBeVisible({ timeout: 30_000 });
  return (await inside.isVisible()) ? "in" : (await notice.innerText()).replace(/\s+/g, " ");
}
const right = async (page, email, password = P) => { const r = await logIn(page, email, password); (r === "in" ? say : fault)(`${email}: the right password: ${r}`); };
const wrong = async (page, email) => { const r = await logIn(page, email, "not-the-password"); (/^Those details don.t match\.$/.test(r) ? say : fault)(`${email}: a wrong password: ${r}`); };
async function askAgain(page, email, n) { await page.getByRole("button", { name: "Email me a link" }).click(); await page.waitForURL(/\/check-email\?/); const m = await mailed(email, n); say(`${email}: asked again, at ${at(page)}; emailed "${m.subject}", type ${new URL(m.link).searchParams.get("type")}`); return m; }

server();
let ph;
/** Somebody new, on a phone and a connection of their own, so one part's tries never count towards another's limits. */
const fresh = async () => { if (ph) { complaints(ph, "in that part"); await ph.context().close(); } ph = await person("phone", PHONE); };
const A = "first@example.com", B = "again@example.com", C = "early@example.com", D = "late@example.com", E = "bylink@example.com", F = "gate@example.com";
await fresh();
await part("signed up, confirmed, and the password logs them in the first time", async () => { const m = await signUp(ph, A); await open(ph, m, A, "the confirming link"); await saw(ph, "after confirming", 120); await logOut(ph); await right(ph, A); await logOut(ph); await wrong(ph, A); await right(ph, A); }, ph);
await part("the link opened twice", async () => { const m = mails(A).at(-1); m.link = m.text.match(/https:\/\/\S+\/auth\/confirm\?\S+/)[0]; await logOut(ph); await open(ph, m, A, "the used link"); await saw(ph, "a used link", 330); await right(ph, A); await logOut(ph); }, ph);
await fresh();
await part("the email didn't come, so they ask for another", async () => { const one = await signUp(ph, B); await ph.getByRole("link", { name: "we can send a new link" }).click(); await ph.waitForURL(/\/login\/link\?/); const two = await askAgain(ph, B, 2); await saw(ph, "check your email, again", 330); await pic(ph, "pw-again"); await open(ph, one, B, "the first link, now replaced"); await open(ph, two, B, "the second"); await logOut(ph); await right(ph, B); await logOut(ph); }, ph);
await fresh();
await part("they try the password before opening the link", async () => { await signUp(ph, C); await wrong(ph, C); const r = await logIn(ph, C, P); say(`${C}: the right password, not confirmed: ${r}`); await pic(ph, "pw-early"); await ph.locator("#main").getByRole("alert").getByRole("link", { name: "Email me a link" }).click(); await ph.waitForURL(/\/login\/link\?/); say("the form has their address:", await ph.locator("input[type=email]").inputValue()); const m = await askAgain(ph, C, 2); await open(ph, m, C, "the new link"); await logOut(ph); await right(ph, C); await logOut(ph); }, ph);
await fresh();
await part("the link a day late", async () => { const m = await signUp(ph, D); q(`update auth.users set confirmation_sent_at = now() - interval '1 day' where email='${D}'`); await open(ph, m, D, "a link that has run out"); await saw(ph, "a link that has run out", 330); await pic(ph, "pw-late"); await ph.locator("#main").getByRole("alert").getByRole("link", { name: "Email me a link" }).click(); await ph.waitForURL(/\/login\/link\?/); await ph.locator("input[type=email]").fill(D); const two = await askAgain(ph, D, 2); await open(ph, two, D, "the new link"); await logOut(ph); await right(ph, D); await logOut(ph); }, ph);
await fresh();
await part("signed up again with the same password before confirming", async () => { const G = "twice@example.com"; await signUp(ph, G); await ph.goto(`${APP}/login/new?next=/account`); await ph.getByLabel("Email address").fill(G); await ph.getByLabel("Password", { exact: true }).fill(P); await ph.getByLabel("Confirm password").fill(P); await ph.getByRole("button", { name: "Create account" }).click(); await ph.waitForURL(/\/check-email\?/); const m = await mailed(G, 2); say(`emailed "${m.subject}", type ${new URL(m.link).searchParams.get("type")}`); await open(ph, m, G, "the second link"); await logOut(ph); await right(ph, G); await logOut(ph); }, ph);
await fresh();
await part("a log-in link asked for from Log in instead, which the service clears the password for", async () => { await signUp(ph, E); await ph.goto(APP + "/login/link?next=/account"); await ph.locator("input[type=email]").fill(E); const m = await askAgain(ph, E, 2); await open(ph, m, E, "the log-in link"); await logOut(ph); say(`${E}: the password after a log-in link: ${await logIn(ph, E, P)}`); }, ph);
await fresh();
await part("the password forgotten, and a new one", async () => { const had = mails(E).length; await ph.goto(APP + "/login/reset"); await ph.locator("input[type=email]").fill(E); await ph.locator("form button[type=submit]").first().click(); const m = await mailed(E, had + 1); say(`emailed "${m.subject}"`); await open(ph, m, E, "the new password's link"); const f = ph.locator("input[type=password]"); await expect(f.first()).toBeVisible(); for (let i = 0; i < (await f.count()); i++) await f.nth(i).fill(N); await ph.locator("form button[type=submit]").first().click(); await ph.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 }); say("landed at", at(ph), pw(E)); await logOut(ph); await right(ph, E, N); await logOut(ph); }, ph);
await fresh();
await part("an account made by a link has no password to type", async () => { await ph.goto(APP + "/login/link?next=/account"); await ph.locator("input[type=email]").fill(F); await askAgain(ph, F, 1); await ph.goto(`${APP}/login/new?next=/account`); await ph.getByLabel("Email address").fill(F); await ph.getByLabel("Password", { exact: true }).fill(P); await ph.getByLabel("Confirm password").fill(P); await ph.getByRole("button", { name: "Create account" }).click(); await ph.waitForTimeout(2500); await saw(ph, "Create account with an address that has an account", 330); }, ph);
await fresh();
await part("a new link for an address with no account at all", async () => { const Z = "nobody@example.com"; await ph.goto(`${APP}/login/link?next=/account&confirm=1`); await ph.locator("input[type=email]").fill(Z); const m = await askAgain(ph, Z, 1); await open(ph, m, Z, "it"); }, ph);
complaints(ph, "in all"); log("of it all", { ok: /invalid_credentials|email_not_confirmed/ });
await done();
