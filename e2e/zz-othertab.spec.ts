import { NORTHFIELD, QUEUE, ROTA, SURVEY, shownJob, withLinks } from "./fixtures/job-links";
import { choosePage, expect, openEditor, pickTitles, test } from "./portfolio-editor";

// A probe, never to be merged: what the press on "Your exhbt" brings when another tab has changed a job link.
test("other tab", async ({ page, context }, info) => {
  test.slow();
  const t0 = Date.now();
  const log: string[] = [];
  const at = () => Date.now() - t0;
  page.on("request", (r) => { if (/\/portfolio(\?|$)/.test(r.url())) log.push(`${at()} > ${r.method()} ${r.url().replace(/^.*?\d\//, "/")} ${r.resourceType()} prefetch=${r.headers()["next-router-prefetch"] ?? "-"} tree=${(r.headers()["next-router-state-tree"] ?? "").length}`); });
  page.on("requestfailed", (r) => { if (/\/portfolio(\?|$)/.test(r.url())) log.push(`${at()} x ${r.failure()?.errorText}`); });
  page.on("response", async (r) => { if (/\/portfolio(\?|$)/.test(r.url())) { const s = r.status(); const b = await r.text().catch(() => ""); log.push(`${at()} < ${s} ${b.length} bytes, loadedAt ${/"loadedAt":"([^"]+)"/.exec(b)?.[1] ?? "none"}`); } });
  page.on("console", (m) => { if (m.text().startsWith("ZZ")) log.push(`${at()} ${m.text()}`); });
  await page.addInitScript(() => {
    for (const k of ["replaceState", "pushState"] as const) {
      const was = history[k].bind(history);
      history[k] = (d: unknown, t: string, u?: string | URL | null) => { console.log(`ZZ ${k} ${String(u ?? "")} ${(new Error().stack ?? "").split("\n").slice(1, 6).map((l) => l.replace(/https?:.*\/chunks\//, "")).join(" < ").slice(0, 300)}`); was(d, t, u); };
    }
    addEventListener("popstate", () => console.log("ZZ popstate"));
    const was = window.fetch.bind(window);
    window.fetch = async (...a: Parameters<typeof fetch>) => {
      const r = await was(...a);
      if (!r.body || !(r.headers.get("content-type") ?? "").includes("text/x-component")) return r;
      let n = 0;
      let pieces = 0;
      const words = new TextDecoder();
      const body = r.body.pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
          transform(c, k) {
            n += c.byteLength;
            pieces++;
            const t = words.decode(c, { stream: true });
            console.log(`ZZ piece ${pieces}: ${c.byteLength}, rows ${[...t.matchAll(/(?:^|\n)([0-9a-f]+):(\w?)/g)].map((m) => m[1] + m[2]).join(" ").slice(0, 200)} | ends ${JSON.stringify(t.slice(-50))}`);
            k.enqueue(c);
          },
          flush() { console.log(`ZZ stream done after ${pieces} pieces, ${n}`); },
        }),
      );
      const copy = new Response(body, { status: r.status, headers: r.headers });
      Object.defineProperty(copy, "url", { value: r.url });
      Object.defineProperty(copy, "redirected", { value: r.redirected });
      return copy;
    };
  });
  await openEditor(page, withLinks(`zz${info.repeatEachIndex}`));
  await choosePage(page, NORTHFIELD);
  const id = (await shownJob(page))!;
  const other = await context.newPage();
  await other.goto(`/job-links/${id}`);
  await other.getByRole("button", { name: `Remove ${SURVEY}` }).click();
  await expect(other.getByRole("list", { name: "Picks, in order" }).getByRole("listitem")).toHaveCount(2);
  log.push(`${at()} the other tab shows two`);
  await other.close();
  expect(await pickTitles(page)).toEqual([QUEUE, SURVEY, ROTA]);
  const link = page.getByRole("link", { name: "Your exhbt", exact: true }).first();
  await page.evaluate(() => {
    const w = window as unknown as { __zz: string[] };
    w.__zz = [];
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) document.addEventListener(type, (e) => w.__zz.push(`${type} on ${(e.target as Element).tagName}.${String((e.target as Element).textContent).slice(0, 20)} prevented=${e.defaultPrevented}`), { capture: true });
    document.addEventListener("click", (e) => setTimeout(() => w.__zz.push(`after click prevented=${e.defaultPrevented} at ${location.href}`), 0));
  });
  log.push(`${at()} press; visible=${await page.evaluate(() => document.visibilityState)} focus=${await page.evaluate(() => document.hasFocus())} href=${await link.getAttribute("href")} open=${await page.evaluate(() => document.querySelectorAll("[popover]:popover-open").length)}`);
  const root = () =>
    page.evaluate(() => {
      const key = Object.keys(document).find((k) => k.startsWith("__reactContainer$"));
      if (!key) return "no root";
      const r = (document as unknown as Record<string, { stateNode: Record<string, unknown> }>)[key]!.stateNode;
      return JSON.stringify({ pending: r.pendingLanes, suspended: r.suspendedLanes, pinged: r.pingedLanes, warm: r.warmLanes, expired: r.expiredLanes, callback: r.callbackNode ? "set" : null, priority: r.callbackPriority, cancel: Boolean(r.cancelPendingCommit), timeout: r.timeoutHandle });
    });
  log.push(`${at()} root before ${await root()}`);
  await link.click();
  let ok = false;
  for (let i = 0; i < 24 && !ok; i++) {
    await page.waitForTimeout(250);
    ok = (await pickTitles(page)).length === 2;
  }
  log.push(`${at()} ${ok ? "TAKEN IN" : "NOT TAKEN IN"} ${JSON.stringify(await page.evaluate(() => (window as unknown as { __zz?: string[] }).__zz ?? ["a new document"]))}`);
  log.push(`${at()} root after ${await root()}`);
  if (!ok) {
    await page.evaluate(() => new Promise((r) => setTimeout(r, 0)));
    log.push(`${at()} root a moment later ${await root()}`);
    await link.click();
    await page.waitForTimeout(3000);
    log.push(`${at()} pressed again: ${(await pickTitles(page)).length}`);
  }
  console.log(`\nZZ ${info.repeatEachIndex}\n${log.join("\n")}\nZZEND`);
  expect(ok).toBe(true);
});
