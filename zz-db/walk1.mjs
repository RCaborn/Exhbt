// What the founders do tonight: EXHBT_START not set, an admin turns the start on for their own browser.
import { answers, APP, asks, complaints, done, email, expect, fault, finished, go, held, HOMEREADY, idOf, LAPTOP, log, logIn, part, person, PHONE, pic, PROJREADY, q, say, saw, server, typeIn, WWW, chooseLink } from "./kit.mjs";
server();
const fetchOn = (page, path, init) => page.evaluate(async ([p, i]) => { const r = await fetch(p, i); return { status: r.status, body: (await r.text()).slice(0, 200) }; }, [path, init]);

/** From a new browser to the start open in it, by the admin panel; then logged out. */
async function openByPanel(page, address, pics) {
  await logIn(page, address); await saw(page, "after the emailed link", 160);
  q(`update profiles set role='exhbt_admin' where id='${idOf(address)}'`);
  await page.goto(APP + "/account"); await saw(page, "Account", 200);
  await page.getByRole("navigation", { name: "Account settings" }).getByRole("link", { name: "Admin" }).click();
  await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Try what’s next" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Try what’s next" })).toBeVisible();
  if (pics) await pic(page, pics + "-0-try");
  await page.getByRole("button", { name: "Turn on the new start", exact: true }).click();
  await expect(page.getByText("On in this browser", { exact: true })).toBeVisible(); await saw(page, "turned on", 260);
  const c = (await page.context().cookies()).find((x) => x.name === "exhbt-try-start"); say("the pass:", { domain: c?.domain, secure: c?.secure, httpOnly: c?.httpOnly, sameSite: c?.sameSite, hours: c && Math.round((c.expires - Date.now() / 1000) / 360) / 10 });
}
const logOut = async (page) => { await page.goto(APP + "/account"); await page.getByRole("button", { name: "Log out", exact: true }).click(); await page.waitForURL(/\/login/); };
/** The rest, once they are signed in: the build, the finished page, what's next, the editor. */
async function toTheEnd(page, address, pics) {
  await asks(page, /Building your exhbt|Here’s your exhbt|Your exhbt has a start/, 60_000); await saw(page, "the build"); if (pics) await pic(page, pics + "-6-build");
  const from = Date.now(); await finished(page); say(`finished ${Math.round((Date.now() - from) / 1000)}s after the build was seen`); await saw(page, "finished"); await page.waitForTimeout(1500); if (pics) await pic(page, pics + "-7-finished");
  log("of the build"); complaints(page, "through the build"); say("held", held(address));
  await go(page).click(); await page.waitForTimeout(700); await saw(page, "what's next", 500); if (pics) await pic(page, pics + "-8-next");
  await page.getByRole("button", { name: /Put it online/ }).click(); await page.waitForTimeout(500); await saw(page, "put it online", 400);
  await go(page).click(); await page.waitForTimeout(500);
  await go(page).click();
  await page.waitForURL(/\/portfolio/); await expect(page.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 }); await page.waitForTimeout(1500); await saw(page, "the exhbt editor", 700); if (pics) await pic(page, pics + "-9-editor");
}

const F1 = "founder-one@example.com", N1 = "new-student-one@example.com", N2 = "new-student-two@example.com";
const phone = await person("the founder's phone", PHONE);
await part("a founder's account, the admin panel, the start turned on (phone)", async () => {
  await openByPanel(phone, F1, "p1");
  log("of the panel"); complaints(phone);
  await phone.getByRole("link", { name: "Open the start" }).click(); await expect(phone.locator("main[data-start]")).toHaveCount(1); await saw(phone, "the start, signed in as themselves", 200);
  await logOut(phone); await saw(phone, "logged out", 120);
  await phone.goto(WWW + "/build"); await saw(phone, "www/build", 100);
  const other = await person("a stranger", LAPTOP); const r = await other.goto(APP + "/build"); say("a stranger at /build:", r.status());
  await other.goto(APP + "/login"); say("a stranger's requests:", { state: await fetchOn(other, "/api/build/state"), link: (await fetchOn(other, "/api/build/link", { method: "POST", headers: { "content-type": "application/json" }, body: '{"names":["zz-one"]}' })).status, health: (await fetchOn(other, "/api/health?only=start")).body, try: (await other.goto(APP + "/admin/try")).status() });
  await other.context().close();
}, phone);
await part("the start logged out, a new address, the link in the same browser (phone)", async () => {
  await phone.goto(APP + "/build"); await expect(phone.locator("main[data-start=signed-out]")).toHaveCount(1); await saw(phone, "the first question", 200);
  await answers(phone, { name: "Alex McNeil", link: "alex-walks-one", pics: "p1" });
  await asks(phone, /^Keep /); await saw(phone, "the account", 500); await pic(phone, "p1-5b-account");
  log("before the account"); complaints(phone, "before the account");
  const m = await email(phone, N1); await saw(phone, "emailed", 300); await pic(phone, "p1-5c-emailed");
  const tab = await phone.context().newPage(); Object.assign(tab, { heard: phone.heard, who: "the phone's new tab" });
  await tab.goto(m.link); say("the link lands on", tab.url().replace(/pass=.*/, "pass=…"));
  await toTheEnd(tab, N1, "p1");
  await saw(phone, "the tab they left", 160);
  await typeIn(tab, HOMEREADY, "profile.headline", "Physics student who likes a clear graph"); await tab.reload(); await expect(tab.locator(HOMEREADY)).toBeAttached({ timeout: 45_000 });
  say("the headline after a reload:", await tab.locator(`${HOMEREADY} [data-path="profile.headline"]`).first().evaluate((e) => e.value ?? e.innerText), "in the table:", q(`select headline from profiles where id='${idOf(N1)}'`));
  log("of the editor"); complaints(tab, "in the editor");
  const back = await tab.goto(APP + "/build"); say("back at /build:", back.status()); await tab.waitForTimeout(2500); await saw(tab, "the start again, with a project", 300);
  await phone.bringToFront(); await phone.waitForTimeout(800); await saw(phone, "the tab they left, at the end", 200); await go(phone).click(); await phone.waitForURL(/\/portfolio/, { timeout: 45_000 }); await saw(phone, "where it leads", 120);
  await tab.close();
}, phone);

const lap = await person("the founder's laptop", LAPTOP);
await part("the panel on a laptop, then the link opened in a browser with no pass", async () => {
  await openByPanel(lap, F1); await logOut(lap);
  await lap.goto(APP + "/build"); await answers(lap, { name: "Rory Walks", link: "rory-walks-two", pics: "l1" }); await asks(lap, /^Keep /); await pic(lap, "l1-5b-account");
  const m = await email(lap, N2);
  const other = await person("the other browser", PHONE);
  say("the other browser had", (await other.context().cookies()).length, "cookies");
  await other.goto(m.link); await other.waitForTimeout(2500); say("lands on", other.url().replace(/pass=.*/, "pass=…"), "cookies:", (await other.context().cookies()).map((c) => c.name).join(" ")); await saw(other, "the other browser", 400); await pic(other, "l1-other-browser");
  complaints(other); log("of the other browser"); say("held", held(N2));
  await go(other).click(); await answers(other, { name: "Rory Walks", link: "rory-walks-two", pics: "o1" });
  await toTheEnd(other, N2, "o1"); log("of the editor there"); complaints(other, "to the end");
  await lap.bringToFront(); await lap.waitForTimeout(800); await saw(lap, "the laptop they left, after", 300);
  // Used once: pressed again it goes on for somebody logged in, and to Log in for anybody else.
  await other.goto(m.link); await saw(other, "the link pressed twice, logged in", 160);
  await lap.goto(m.link); await saw(lap, "the used link in the laptop, logged out", 260);
  await other.context().close();
}, lap);
await part("the founder uses the address their account already has (laptop)", async () => {
  await lap.goto(APP + "/build"); await lap.waitForTimeout(2500); await saw(lap, "back at the start", 300);
  if (await lap.getByText("Welcome back").isVisible().catch(() => false)) await go(lap).click();
  await lap.waitForTimeout(800); await saw(lap, "after Carry on", 200);
  if (!(await lap.locator("#start-email").isVisible().catch(() => false))) { await lap.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase("x"); }); await lap.goto(APP + "/build"); await answers(lap, { name: "Rory Walks", link: "rory-walks-three" }); }
  await expect(lap.locator("#start-email")).toBeVisible();
  const m = await email(lap, F1); await lap.goto(m.link); await lap.waitForTimeout(2500); say("lands on", lap.url().replace(/pass=.*/, "pass=…")); await saw(lap, "signed in to the account they had", 300);
  if (/link/i.test(await lap.locator("#start-q").innerText())) await chooseLink(lap, "rory-walks-three");
  await toTheEnd(lap, F1, "l2"); log("of the editor"); complaints(lap, "to the end");
}, lap);
await part("the same founder again, whose account has a project and a link now", async () => {
  await logOut(lap); await lap.goto(APP + "/build"); await saw(lap, "the start, logged out again", 200);
  await answers(lap, { name: "Rory Again", heading: "design", link: "rory-walks-four" }); const m = await email(lap, F1); await lap.goto(m.link); await lap.waitForTimeout(3500); await saw(lap, "with a project already", 500); await pic(lap, "l3-has-one"); say("held", held(F1));
  log("with a project already"); complaints(lap);
}, lap);
await part("a founder on Max by hand, with a name, a link and a project already, builds a second", async () => {
  const id = idOf(F1); q(`insert into subscriptions (user_id, plan, status, provider_subscription_id) values ('${id}','max','active','comp_walk')`);
  await lap.reload(); await lap.waitForTimeout(3000); await saw(lap, "on Max", 400); await pic(lap, "l4-max");
  for (let i = 0; i < 3 && !(await lap.getByRole("heading", { name: /^Here’s your exhbt/ }).isVisible().catch(() => false)); i++) {
    const s = await lap.locator("#start-q").innerText(); say("asked:", s);
    if (/Building/.test(s)) break;
    await go(lap).click(); await lap.waitForTimeout(1500);
  }
  await finished(lap); await saw(lap, "finished on Max", 300); await go(lap).click(); await lap.waitForTimeout(600); await saw(lap, "what's next on Max", 400);
  say("held", held(F1)); log("on Max"); complaints(lap);
  await lap.getByRole("button", { name: /Read it through|Check \d+/ }).click(); await expect(lap.locator(PROJREADY)).toBeAttached({ timeout: 45_000 }); await saw(lap, "the project editor", 500); await pic(lap, "l4-project-editor");
  log("of the project editor"); complaints(lap, "in the project editor");
}, lap);
await part("turned off again", async () => {
  await lap.goto(APP + "/admin/try"); await lap.getByRole("button", { name: "Turn off the new start", exact: true }).click(); await expect(lap.getByRole("button", { name: "Turn on the new start", exact: true })).toBeVisible();
  say("/build now:", (await lap.goto(APP + "/build")).status()); await saw(lap, "off", 200);
}, lap);
log("at the end"); await done();
