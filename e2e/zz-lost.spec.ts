import { expect, test, type Page } from "@playwright/test";
import { answers, KEY, kept, open, openOn, PHONE, ready, switchOn } from "./start";
import { makePdf } from "./doc-fixtures";
import { cleanStart, newStart, startReducer, whoOf, type StartAction } from "../lib/start/state";

/* A probe, never to be committed: whether leaving while the start asks if this browser holds files takes the answers away. */
test.beforeAll(({ request }) => ready(request));
test.use({ viewport: PHONE });
test.beforeEach(async ({ page }) => {
  test.setTimeout(process.env.CI ? 900_000 : 60_000);
  await switchOn(page.context());
  await page.addInitScript((key) => {
    const say = (what: string, more = "") => sessionStorage.setItem("zz", `${sessionStorage.getItem("zz") ?? ""}${Math.round(performance.now())} ${what} ${more}; `);
    const copy = localStorage.getItem(key);
    say("BEGINS", copy ? (/"step":"[a-z]+"/.exec(copy)?.[0] ?? "?") + (/"subject":"[^"]*"/.exec(copy)?.[0] ?? "") : "no copy");
    const put = Storage.prototype.setItem, out = Storage.prototype.removeItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === key) say("writes", /"subject":"[^"]*"/.exec(v)?.[0]);
      return put.call(this, k, v);
    };
    Storage.prototype.removeItem = function (k: string) {
      if (k === key) say("REMOVES");
      return out.call(this, k);
    };
    addEventListener("pagehide", (e) => say("pagehide", String(e.persisted)));
    const idb = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (...a: Parameters<typeof idb>) {
      const r = idb.apply(this, a);
      say("asks");
      r.addEventListener("success", () => say("asked"));
      r.addEventListener("error", () => say("ask failed", String(r.error?.name)));
      return r;
    };
  }, KEY);
});
const log = (page: Page) => page.evaluate(() => { const l = sessionStorage.getItem("zz"); sessionStorage.removeItem("zz"); return l; });

const now = () => new Date();
const atStudying = () => cleanStart(([{ do: "name", name: "Alex McNeil" }, { do: "next", now: now() }, { do: "heading", heading: "data" }, { do: "next", now: now() }] as StartAction[]).reduce(startReducer, newStart(whoOf(null), crypto.randomUUID())))!;

for (const kind of ["answers", "file"] as const)
  for (let i = 0; i < 6; i++)
    test(`${kind} ${i}`, async ({ page }) => {
      let [gone, behind, n] = [0, 0, 0];
      const begin = async () => {
        await openOn(page, kind === "answers" ? atStudying() : answers("Alex McNeil"));
        if (kind === "answers") {
          await expect(page.locator("#start-subject")).toBeVisible();
        } else {
          await open(page, "/build?step=work");
          await page.locator("input[data-pick=file]").setInputFiles({ name: "Waits.pdf", mimeType: "application/pdf", buffer: makePdf(["We timed how long people waited at the surgery on Mill Road for four weeks and logged 212 visits in a spreadsheet, then moved the booking desk and timed them again."]) });
          await expect.poll(async () => (await kept(page))?.state.files.at(-1)?.status).toBe("ready");
        }
      };
      await begin();
      for (let k = 0; k < 45; k++) {
        await log(page);
        const at = 600 + ((k * 37 + i * 131) % 1500);
        await page.waitForFunction((ms) => performance.now() > ms, at);
        if (kind === "answers") await page.locator("#start-subject").fill(`Physics ${k}`);
        await Promise.all([page.waitForEvent("load"), page.evaluate(() => location.assign("/build?step=link"))]);
        await expect(page.locator(".start[data-ready]")).toBeAttached();
        n++;
        const copy = await kept(page);
        const subject = copy?.state.study.subject;
        if (!copy || (kind === "file" && !copy.state.files.length)) {
          gone++;
          console.log(`RACE ${kind} ${i}.${k} GONE | left at ${at} | ${await log(page)}`);
          await begin();
        } else if (kind === "answers" && subject !== `Physics ${k}`) {
          behind++;
          console.log(`RACE ${kind} ${i}.${k} BEHIND ${subject} | left at ${at} | ${await log(page)}`);
        }
      }
      console.log(`RACE ${kind} ${i} | ${n} goes, ${gone} gone, ${behind} behind`);
    });
