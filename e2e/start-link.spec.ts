import { expect, test, type Page } from "@playwright/test";
import { PLAN_NAMES } from "../lib/entitlements";
import { backToBuild } from "../lib/start-types";
import { answers, answersWith, axe, chips, connection, field, fits, go, heading, kept, LAPTOP, open, openOn, PHONE, problem, put, ready, said, SIZES, switchOn, uniqueLink, wall } from "./start";

/**
 * The start's fifth question (decision 0045): their link, asked about as they type, with other names one press away. The
 * server's side of it is e2e/start-server.spec.ts, and what a name could give is e2e/start-lists.spec.ts.
 */

test.beforeAll(async ({ request }) => {
  test.setTimeout(300_000);
  await ready(request);
});
test.beforeEach(async ({ page }, info) => {
  test.setTimeout(120_000);
  await page.setExtraHTTPHeaders(connection(info));
  await switchOn(page.context());
});

const FREE = "Nobody has it yet.";
/** Someone else's account takes a link, from a connection of its own. */
async function takenBy(page: Page, link: string) {
  const r = await page.context().browser()!.newContext({ baseURL: new URL(page.url()).origin, extraHTTPHeaders: connection(test.info()) });
  await r.request.get("/dev/start?switch=on", { maxRedirects: 0 });
  await r.request.get(`/auth/dev?email=${link}@example.com&next=/account`, { maxRedirects: 0 });
  const did = (await (await r.request.post("/dev/start", { data: { claim: link } })).json()) as { saved?: boolean };
  await r.close();
  expect(did.saved, `${link} is somebody else's`).toBe(true);
}
/** Answers for the names asked about, held until `let_go`, with each request's names noted. */
async function server(page: Page, answer: (name: string) => string | null = () => "free") {
  const asked: string[][] = [];
  let hold: Promise<void> | null = null;
  let let_go = () => {};
  await page.route("**/api/build/link", async (route) => {
    const { names } = route.request().postDataJSON() as { names: string[] };
    asked.push(names);
    if (hold) await hold;
    if (names.some((x) => answer(x) === null)) return route.fulfill({ status: 503, json: {} }).catch(() => {});
    await route.fulfill({ json: { names: names.map((name) => ({ name, answer: answer(name) })) } }).catch(() => {});
  });
  return { asked, hold: () => void (hold = new Promise((r) => (let_go = () => (r(), (hold = null))))), go: () => let_go() };
}

for (const [on, viewport] of SIZES) {
  test.describe(`on ${on}`, () => {
    test.use({ viewport, hasTouch: viewport === PHONE });

    test("a free link is filled in, others are a press away, and Make it mine sends it to the page", async ({ page }) => {
      const [first, last] = [uniqueLink("al"), "mcneil"];
      await openOn(page, answers(`${first} ${last}`));
      await expect(heading(page, `Pick your link, ${first}`)).toBeVisible();
      await expect(page).toHaveTitle(`Pick your link, ${first} · Exhbt`);
      await expect(said(page)).toContainText(FREE);
      await expect(said(page)).toContainText(`A free account reserves it for you. You need ${PLAN_NAMES.premium} to go online or change it.`);
      await expect(field(page)).toHaveValue(/^[a-z0-9-]+$/);
      if (viewport === LAPTOP) await expect(field(page)).toBeFocused();
      else await expect(field(page)).not.toBeFocused();
      // Their first name by itself is only ever a chip.
      await expect(field(page)).not.toHaveValue(first);
      await expect(chips(page).first()).toHaveText(first);
      await fits(page, "the link");
      await axe(page, "the link, free");

      await chips(page).first().click();
      await expect(field(page)).toHaveValue(first);
      await expect(said(page)).toContainText(FREE);
      await expect(chips(page).filter({ hasText: new RegExp(`^${first}$`) })).toHaveCount(0);
      await go(page).click();
      await expect(heading(page, `Reserve ${first}.exhbt.co.uk`)).toBeVisible();
      await expect(wall(page).locator(".start-address-pill")).toHaveText(`${first}.exhbt.co.uk`);
      await expect(page.locator(".start-flyer")).toHaveCount(0);
      await expect(page).toHaveURL(/step=make$/);
    });

    test("what is wrong with a link is said under it, and Make it mine says it again over the button", async ({ page }) => {
      await server(page, (x) => (x === "sam" ? "not-free" : "free"));
      await openOn(page, answers());
      await expect(said(page)).toContainText(FREE);
      await field(page).fill("Alex.Mc Neil_2");
      await expect(field(page)).toHaveValue("alex-mc-neil-2");
      await expect(page.locator(".start-addr b")).toHaveText(".exhbt.co.uk");
      await field(page).fill("ab");
      await expect(said(page)).toHaveText("A link needs at least 3 characters.");
      await go(page).click();
      await expect(problem(page)).toHaveText("A link needs at least 3 characters.");
      await expect(said(page)).toHaveCount(0);
      await axe(page, "the link, too short");
      await field(page).fill("");
      await expect(said(page)).toHaveText("Type a name, or tap one below.");
      await go(page).click();
      await expect(problem(page)).toHaveText("Type the link you want, or pick one later.");
      await field(page).fill("sam");
      await expect(said(page)).toHaveText("That one isn’t free. Try one of these.");
      await expect(chips(page).first()).toBeVisible();
      await axe(page, "the link, taken");
      await go(page).click();
      await expect(problem(page)).toHaveText("That one isn’t free. Try one of these.");
      await expect(heading(page, "Pick your link, Alex")).toBeVisible();
      await fits(page, "a link that is taken");
      // One of ours is no different from one that is taken, and isn't asked about.
      await field(page).fill("admin");
      await expect(said(page)).toHaveText("That one isn’t free. Try one of these.");
    });

    test("a long name and a long link are whole, on one line or two", async ({ page }) => {
      await server(page);
      await openOn(page, answers("Maximiliana Featherstonehaugh-Cholmondeley"));
      await expect(said(page)).toContainText(FREE);
      await fits(page, "a long name");
      for (const link of ["maximiliana-featherstonehaugh", "featherstonehaugh-cholmondeley"]) {
        await field(page).fill(link);
        await expect(page.locator(".start-addr[data-two]")).toBeAttached();
        // Every letter shows: the field is as wide as what is in it.
        expect(await field(page).evaluate((e) => (e as HTMLInputElement).scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
        await expect(said(page)).toContainText(FREE);
        await fits(page, link);
      }
      await go(page).click();
      await expect(heading(page, "Reserve your link")).toBeVisible();
      await fits(page, "the account with a long link");
      await axe(page, "the account with a long link");
    });
  });
}

test.describe("asking the server", () => {
  test.use({ viewport: PHONE });

  test("a link somebody has isn't offered, and their first name is a chip only when it is free", async ({ page }) => {
    const first = uniqueLink("sam");
    await openOn(page, answers(`${first} Okoro`));
    await expect(said(page)).toContainText(FREE);
    const filled = await field(page).inputValue();
    await takenBy(page, filled);
    await takenBy(page, first);
    await page.reload();
    await expect(said(page)).toContainText(FREE);
    await expect(field(page)).not.toHaveValue(filled);
    await expect(chips(page).filter({ hasText: new RegExp(`^(${first}|${filled})$`) })).toHaveCount(0);
    await field(page).fill(filled);
    await expect(said(page)).toContainText("That one isn’t free. Try one of these.");
  });

  test("typed quickly, it asks once, for the link they stopped on, and never about one twice", async ({ page }) => {
    const s = await server(page);
    await openOn(page, answers());
    await expect(said(page)).toContainText(FREE);
    s.asked.length = 0;
    await field(page).fill("");
    await field(page).pressSequentially("alex-in-leeds", { delay: 40 });
    await expect(said(page)).toContainText(FREE);
    expect(s.asked.length).toBe(1);
    expect(s.asked[0]![0]).toBe("alex-in-leeds");
    expect(s.asked[0]!.length).toBeLessThanOrEqual(4);
    await page.keyboard.press("Backspace");
    await page.keyboard.press("s");
    await page.waitForTimeout(700);
    expect(s.asked.length).toBe(1);
  });

  test("Make it mine while it is checking goes on as soon as it knows, and a link changed in the meantime doesn't", async ({ page }) => {
    const s = await server(page);
    await openOn(page, answers());
    await expect(said(page)).toContainText(FREE);
    s.hold();
    await field(page).fill("alex-of-leeds");
    await expect(said(page)).toHaveText("Checking");
    await go(page).click();
    await expect(go(page)).toHaveAttribute("aria-busy", "true");
    await field(page).fill("alex-of-york");
    await expect(go(page)).not.toHaveAttribute("aria-busy", "true");
    s.go();
    await expect(said(page)).toContainText(FREE);
    await expect(heading(page, "Pick your link, Alex")).toBeVisible();
    s.hold();
    await field(page).fill("alex-of-bath");
    await go(page).click();
    await page.waitForTimeout(500);
    s.go();
    await expect(heading(page, "Reserve alex-of-bath.exhbt.co.uk")).toBeVisible();
  });

  test("when it can't be checked it says so and they carry on, and it is asked again when they are back online", async ({ page, context }) => {
    let up = false;
    await server(page, () => (up ? "free" : null));
    await openOn(page, answers());
    await expect(said(page)).toHaveText("We can’t check that right now. Carry on and we’ll check it when you sign up.");
    await axe(page, "the link, unchecked");
    await go(page).click();
    await expect(heading(page, "Reserve alexmcneil.exhbt.co.uk")).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(heading(page, "Pick your link, Alex")).toBeVisible();
    await context.setOffline(true);
    await field(page).fill("alex-of-leeds");
    await expect(said(page)).toContainText("We can’t check that right now.");
    up = true;
    await context.setOffline(false);
    await expect(said(page)).toContainText(FREE);
    await expect(field(page)).toHaveValue("alex-of-leeds");
  });

  test("a name in another script: an empty field that says what a link takes, and no wrong guesses", async ({ page }) => {
    const s = await server(page);
    await openOn(page, answers("王小明"));
    await expect(heading(page, "Pick your link, 王小明")).toBeVisible();
    await expect(field(page)).toHaveValue("");
    await expect(said(page)).toHaveText("A link uses a to z, numbers and hyphens. Type your name in those letters.");
    await expect(chips(page)).toHaveCount(0);
    expect(s.asked).toEqual([]);
    await fits(page, "a name in another script");
    await field(page).fill("xiaoming");
    await expect(said(page)).toContainText(FREE);
  });

  test("later: no link, and coming back to it starts again", async ({ page }) => {
    await server(page);
    await openOn(page, answers());
    await expect(said(page)).toContainText(FREE);
    await page.getByRole("button", { name: "I’ll pick a link later" }).click();
    await expect(heading(page, "Save your exhbt")).toBeVisible();
    await expect(wall(page).locator(".start-address-pill")).toHaveCount(0);
    await expect(page.getByText("A free account keeps your page.")).toBeVisible();
    await page.goBack();
    await expect(heading(page, "Pick your link, Alex")).toBeVisible();
    await expect(field(page)).toHaveValue("alexmcneil");
    await go(page).click();
    await expect(heading(page, "Reserve alexmcneil.exhbt.co.uk")).toBeVisible();
  });

  test("a link put off stays put off through Back and Forward, until Make it mine is pressed", async ({ page }) => {
    await server(page);
    await openOn(page, answers());
    await expect(said(page)).toContainText(FREE);
    await page.getByRole("button", { name: "I’ll pick a link later" }).click();
    await expect(heading(page, "Save your exhbt")).toBeVisible();
    await page.goBack();
    await expect(heading(page, "Pick your link, Alex")).toBeVisible();
    await expect(said(page)).toContainText(FREE);
    await page.goForward();
    // Seen again and not taken: the account doesn't promise a link they put off.
    await expect(heading(page, "Save your exhbt")).toBeVisible();
    await expect(wall(page).locator(".start-address-pill")).toHaveCount(0);
    await expect.poll(async () => (await kept(page))?.state).toMatchObject({ step: "account", noLink: true });
    await page.goBack();
    await go(page).click();
    await expect(heading(page, "Reserve alexmcneil.exhbt.co.uk")).toBeVisible();
    await expect.poll(async () => (await kept(page))?.state).toMatchObject({ link: "alexmcneil", noLink: false });
  });

  test("what Free gives is three lines at most on most phones, and whole on the narrowest", async ({ page }) => {
    await server(page);
    await openOn(page, answers());
    await expect(said(page)).toContainText(FREE);
    const lines = () => said(page).evaluate((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)));
    for (const [width, most] of [[390, 3], [360, 3], [320, 4]] as const) {
      await page.setViewportSize({ width, height: 640 });
      await expect.poll(lines, { message: `at ${width}` }).toBeLessThanOrEqual(most);
      await fits(page, `the link at ${width}`);
    }
  });

  test("a link they typed stays when their name changes, and one we filled in is made again", async ({ page }) => {
    await server(page);
    await openOn(page, answers());
    await expect(field(page)).toHaveValue("alexmcneil");
    await open(page, "/build?step=name");
    await page.locator("#start-name").fill("Priya Shah");
    for (let i = 0; i < 2; i++) await go(page).click();
    await page.getByRole("button", { name: "I’m not studying" }).click();
    await page.getByRole("button", { name: "I’ll add work later" }).click();
    await expect(field(page)).toHaveValue("priyashah");
    await field(page).fill("shah-data");
    await expect(said(page)).toContainText(FREE);
    await expect.poll(async () => (await kept(page))?.state.link).toBe("shah-data");
    await page.reload();
    await expect(field(page)).toHaveValue("shah-data");
    await expect(said(page)).toContainText(FREE);
  });

  test("a link that went to somebody else before it could be kept is asked for again, and is not on their page", async ({ page, request }) => {
    const [mine, email] = [uniqueLink("alex"), `${uniqueLink("raced")}@example.com`];
    const state = answersWith(mine);
    await openOn(page, state);
    await expect(wall(page).locator(".start-address-pill")).toHaveText(`${mine}.exhbt.co.uk`);
    await takenBy(page, mine);
    void request;
    await page.goto(`/auth/dev?email=${email}&next=${encodeURIComponent(backToBuild(state.build.id))}`);
    await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
    await expect.poll(async () => (await kept(page))?.state.build.link).toBe("taken");
    await expect(wall(page).locator(".start-address-pill")).toHaveCount(0);
    // Back at the question, it is said of the link, and another can be had.
    const done = (await kept(page))!;
    done.state.step = "link";
    done.state.build.finished = true;
    await put(page, done.state, { owner: done.owner });
    await open(page, "/build?step=link");
    await expect(said(page)).toContainText("That one isn’t free.");
    const other = uniqueLink("other");
    await field(page).fill(other);
    await expect(said(page)).toContainText(FREE);
    await go(page).click();
    await expect.poll(async () => (await kept(page))?.state.build.link).toBe("yours");
    await expect(wall(page).locator(".start-address-pill")).toHaveText(`${other}.exhbt.co.uk`);
  });
});

test.describe("other ways of using it", () => {
  test("the keyboard alone: the ring is for them, and Enter is Make it mine", async ({ page }) => {
    await page.setViewportSize(LAPTOP);
    await server(page);
    await openOn(page, answers());
    // On a touch screen the field waits to be asked for, or the keyboard would cover the links to choose from.
    if (await page.evaluate(() => matchMedia("(pointer: fine)").matches)) await expect(field(page)).toBeFocused();
    else {
      await expect(said(page)).toContainText(FREE);
      await expect(field(page)).not.toBeFocused();
      await field(page).focus();
    }
    await expect(said(page)).toContainText(FREE);
    await page.keyboard.press("Tab");
    await expect(chips(page).first()).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(field(page)).toBeFocused();
    await expect(page.locator(".start-addr")).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("End");
    await page.keyboard.type("-data");
    await expect(said(page)).toContainText(FREE);
    await page.keyboard.press("Home");
    await page.keyboard.type("x y");
    // The cursor stays where they are typing though the space became a hyphen.
    await expect(field(page)).toHaveValue("x-yalexmcneil-data");
    expect(await field(page).evaluate((e) => (e as HTMLInputElement).selectionStart)).toBe(3);
    await expect(said(page)).toContainText(FREE);
    await page.keyboard.press("Enter");
    await expect(heading(page, "Reserve x-yalexmcneil-data.exhbt.co.uk").or(heading(page, "Reserve your link"))).toBeFocused();
  });

  test("less motion: the address is on the page at once and nothing flies", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      const w = window as unknown as { flew: number };
      w.flew = 0;
      new MutationObserver((all) => all.forEach((m) => m.addedNodes.forEach((x) => (x as Element).className === "start-flyer" && w.flew++))).observe(document, { childList: true, subtree: true });
    });
    await server(page);
    await openOn(page, answers());
    await expect(said(page)).toContainText(FREE);
    await go(page).click();
    await expect(wall(page).locator(".start-address-pill span")).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { flew: number }).flew)).toBe(0);
  });

  for (const [w, h, keys] of [[390, 844, 460], [360, 640, 340]] as const) {
    test(`at ${w} by ${h} with the keyboard up, the link, what is said of it and the button are above the keys`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await server(page, (x) => (x === "sam" ? "not-free" : "free"));
      await openOn(page, answers());
      await expect(said(page)).toContainText(FREE);
      await fits(page, `${w} by ${h}`);
      await field(page).focus();
      await page.setViewportSize({ width: w, height: keys });
      await expect(page.locator(".start[data-typing]")).toBeAttached();
      for (const link of ["alex-of-leeds", "maximiliana-featherstonehaugh", "sam"]) {
        await field(page).fill(link);
        await expect(said(page)).toContainText(link === "sam" ? "isn’t free" : FREE);
        for (const what of [field(page), said(page).locator("b"), go(page), ...(link === "sam" ? [chips(page).first()] : [])]) await expect(what, link).toBeInViewport({ ratio: 0.99 });
      }
    });
  }

  test("a phone on its side has the sheet beside the page, with all of it in view", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await server(page);
    await openOn(page, answers());
    await expect(said(page)).toContainText(FREE);
    await fits(page, "on its side");
    await expect(go(page)).toBeInViewport({ ratio: 1 });
    await expect(field(page)).toBeInViewport({ ratio: 1 });
  });
});
