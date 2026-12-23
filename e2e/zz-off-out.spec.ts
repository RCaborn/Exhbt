import { FULL } from "./fixtures/portfolio-pages";
import { fresh, openEditor, settle, signUpToEditor, test, waitReady } from "./portfolio-editor";

// Throwaway (break-off): logging out and deleting an account, for someone who never saw the start; the start's address; the note on Safari. Prints; asserts nothing.
const say = (s: string) => console.log(s.split("\n").map((l) => `ZZ| ${l}`).join("\n"));

test("logging out leaves nothing behind and says nothing", async ({ page, context, browserName }) => {
  test.setTimeout(240_000);
  const heard: string[] = [];
  page.on("pageerror", (e) => heard.push(`pageerror ${e.message}`)); page.on("console", (m) => { if (m.type() !== "log" && m.type() !== "info") heard.push(`${m.type()} ${m.text().slice(0, 200)}`); });
  await signUpToEditor(page, "zzout");
  await page.goto("/account"); await page.waitForTimeout(1500); heard.length = 0;
  const dbs = () => page.evaluate(async () => (indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name).join(",") : "cannot list") || "none");
  say(`${browserName} databases before: ${await dbs()}`);
  const out = page.getByRole("button", { name: /log out/i }).locator("visible=true").first(); say(`${browserName} log out buttons: ${await out.count()}`);
  const t = Date.now(); await out.click(); await page.waitForURL((u) => !u.pathname.startsWith("/account"), { timeout: 20_000 });
  say(`${browserName} logged out in ${Date.now() - t}ms at ${new URL(page.url()).pathname}`); await page.waitForTimeout(1500);
  say(`${browserName} databases after: ${await dbs()}; heard: ${heard.join(" || ") || "nothing"}; cookies: ${(await context.cookies()).map((c) => c.name).join(",")}`);
});

test("the start's address, switched off, whoever asks", async ({ request, browserName, context, page }) => {
  for (const p of ["/build", "/build?pass=x.y", "/build?step=link", "/build/more", "/api/build/state", "/admin/try", "/nowhere"]) {
    const r = await request.get(p, { maxRedirects: 0, headers: { cookie: "exhbt-try-start=dHJ5LXN0YXJ0Ljk5OTk5OTk5OTk.bad" } });
    say(`${browserName} ${p} -> ${r.status()} ${r.headers()["location"] ?? ""} set-cookie ${r.headers()["set-cookie"] ?? "none"} ${(await r.text()).includes("Build your exhbt") ? "SAYS Build your exhbt" : ""}`);
  }
  await page.goto("/build"); const [a, at] = [await page.locator("body").innerText(), await page.title()];
  await page.goto("/nowhere"); const [b, bt] = [await page.locator("body").innerText(), await page.title()];
  say(`${browserName} /build reads as any address we don't have: ${a === b && at === bt} (${at} / ${bt}) ${a === b ? "" : `\n${a.slice(0, 500)}\n---\n${b.slice(0, 500)}`}`);
  void context;
});

test("the note: closed, then away and Back; a word changed; another tab", async ({ page, context, browserName }) => {
  test.setTimeout(300_000);
  const note = page.locator(".astryx-toast").filter({ hasText: "Your whole page is now called your exhbt." });
  await openEditor(page, fresh(FULL, "zzback"));
  await page.goto("/portfolio?names=old"); await waitReady(page); await settle(page); await note.waitFor();
  await note.getByRole("button").click(); await note.waitFor({ state: "detached" });
  say(`${browserName} told: ${(await context.cookies()).some((c) => c.name === "exhbt_names_told")}`);
  await page.evaluate(() => ((window as unknown as { __same: number }).__same = 1));
  const links = await page.evaluate(() => [...document.querySelectorAll<HTMLAnchorElement>("a[href^='/']")].filter((a) => a.getClientRects().length && !a.closest("[inert]") && !a.target).map((a) => a.getAttribute("href")!));
  say(`${browserName} links: ${[...new Set(links)].slice(0, 20).join(" ")}`);
  const href = ["/account", "/exhbts", "/exhbts/new", "/roadmap", "/roadmap/new"].find((h) => links.includes(h));
  if (!href) return say("no link to leave by");
  await page.locator(`a[href="${href}"]`).locator("visible=true").first().click(); await page.waitForURL(`**${href}`); await page.waitForTimeout(1500);
  const same = await page.evaluate(() => (window as unknown as { __same?: number }).__same === 1);
  await page.goBack(); await waitReady(page); await settle(page); await page.waitForTimeout(1500);
  say(`${browserName} closed, ${href} (${same ? "no reload" : "a full load"}), Back: the note is ${(await note.count()) ? "BACK" : "not there"}`);
});
