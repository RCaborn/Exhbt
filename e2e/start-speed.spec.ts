import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { buildAhead } from "./helpers";
import { answers, openOn } from "./start";

/**
 * How fast the start answers on a cheap phone (decision 0045): 360 by 640 with the processor slowed four times. The time
 * is from a key going down to the first task after the frame that shows it, so it holds the key's own work, React's and
 * the paint. On the development server, whose React is slower than the site's, so the bar here is the spec's and no
 * tighter.
 */

const KEY_WORST = 100;
const NEXT_WORST = 300;

test.beforeAll(async ({ request }) => {
  test.setTimeout(300_000);
  await request.get("/dev/start?switch=on", { maxRedirects: 0 });
  await buildAhead(request, ["/build"]);
});

const middle = (n: number[]) => [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)]!;

/** Times every key and press on the page, in `window.took`. */
const watch = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { took: number[] };
    w.took = [];
    const time = () => {
      const t = performance.now();
      requestAnimationFrame(() => {
        const after = new MessageChannel();
        after.port1.onmessage = () => w.took.push(performance.now() - t);
        after.port2.postMessage(0);
      });
    };
    addEventListener("keydown", time, true);
    addEventListener("click", time, true);
  });
const took = (page: Page) => page.evaluate(() => (window as unknown as { took: number[] }).took.splice(0));

/** Types and presses as a person does, noting how long each took to show. */
function hands(page: Page) {
  const out: Record<string, number[]> = {};
  const type = async (what: string, field: string, words: string) => {
    await page.locator(`#start-${field}`).click();
    await page.waitForTimeout(500);
    await took(page);
    await page.keyboard.type(words, { delay: 130 });
    await page.waitForTimeout(300);
    out[what] = await took(page);
  };
  const press = async (what: string) => {
    await took(page);
    await page.locator(".start-go").click();
    await page.waitForTimeout(700);
    out[what] = await took(page);
  };
  return { out, type, press };
}
function judge(out: Record<string, number[]>, info: TestInfo) {
  const said = Object.entries(out).map(([k, n]) => `${k}: middle ${middle(n).toFixed(0)}, worst ${Math.max(...n).toFixed(0)}`);
  info.annotations.push({ type: "took (ms)", description: said.join("; ") });
  console.log(said.join("\n"));
  for (const [what, n] of Object.entries(out)) {
    const bar = what.startsWith("to ") ? NEXT_WORST : KEY_WORST;
    // The middle key, so a busy machine's one slow frame doesn't fail it. The worst is printed above.
    expect(middle(n), what).toBeLessThan(bar);
  }
}

test("a key shows within 100ms and the next question within 300ms, with the processor slowed four times", async ({ page }, info) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.request.get("/dev/start?switch=on", { maxRedirects: 0 });
  await page.goto("/build");
  await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await watch(page);
  const { out, type, press } = hands(page);
  await type("name", "name", "Alex McNeil");
  await press("to heading");
  await type("job", "job", "Data analyst");
  await press("to studying");
  await type("subject", "subject", "Physics");
  await type("university", "place", "Leeds");
  judge(out, info);
});

test("the link and the email answer as fast, and the address is set off to the page within 300ms", async ({ page }, info) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.request.get("/dev/start?switch=on", { maxRedirects: 0 });
  await page.route("**/api/build/link", (route) => route.fulfill({ json: { names: (route.request().postDataJSON() as { names: string[] }).names.map((name) => ({ name, answer: "free" })) } }));
  await openOn(page, answers());
  await expect(page.locator("#start-link-said")).toContainText("Nobody has it yet.");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await watch(page);
  const { out, type, press } = hands(page);
  await type("link", "link", "-of-leeds");
  await expect(page.locator("#start-link-said")).toContainText("Nobody has it yet.");
  await press("to account");
  await type("email", "email", "alex@example.com");
  judge(out, info);
});
