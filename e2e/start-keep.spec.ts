import { readFileSync } from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import ts from "typescript";
import type * as Keep from "../lib/start/keep";
import type * as Files from "../lib/start/keep-files";

/**
 * The start's copy in the browser (decision 0045), run as it ships on an empty page: lib/start/keep.ts and keep-files.ts
 * import nothing from the rest of the site, so they are served by themselves and the browser's own storage does the rest.
 */

type State = { name: string };
declare global {
  interface Window {
    keep: typeof Keep;
    files: typeof Files;
    k: Keep.Keep<State>;
    heard: string[];
  }
}

const script = (name: string) =>
  ts
    .transpileModule(readFileSync(`lib/start/${name}.ts`, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
    .outputText.replace('"./keep-files"', '"./keep-files.js"');

async function serve(context: BrowserContext) {
  await context.route("**/__keep/*", (route) => {
    const name = route.request().url().split("/").pop()!;
    if (name.endsWith(".js")) return route.fulfill({ contentType: "text/javascript", body: script(name.replace(".js", "")) });
    return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>keep</title>" });
  });
}
/** Opens the page as a person whose account is `owner`. `before` runs first, to break something. */
async function open(page: Page, owner: string | null = null, before?: () => void) {
  if (before) await page.addInitScript(before);
  await page.goto("/__keep/page");
  await page.evaluate(async (who) => {
    const at = (n: string) => `/__keep/${n}.js`;
    window.keep = await import(at("keep"));
    window.files = await import(at("keep-files"));
    // Only a name is let through, as cleanStart lets through only what it lists.
    window.k = window.keep.openKeep((raw) => (raw && typeof (raw as State).name === "string" ? { name: (raw as State).name } : null), who);
    window.heard = [];
    window.k.watch({ moved: () => window.heard.push("moved"), cleared: () => window.heard.push("cleared"), out: () => window.heard.push("out") });
  }, owner);
}
const read = (page: Page) => page.evaluate(() => window.k.read()?.name ?? null);
const write = (page: Page, name: string) => page.evaluate((n) => window.k.write({ name: n }), name);
const putFile = (page: Page, id: string) => page.evaluate((i) => window.files.putKept("files", i, new File(["words in it"], "report.pdf", { type: "application/pdf" })), id);
const fileText = (page: Page, id: string) => page.evaluate(async (i) => (await window.files.getKept("files", i))?.text() ?? null, id);
const age = (page: Page, days: number) =>
  page.evaluate((d) => {
    const c = JSON.parse(localStorage.getItem("exhbt-build-v1")!);
    localStorage.setItem("exhbt-build-v1", JSON.stringify({ ...c, at: c.at - d * 24 * 60 * 60 * 1000 }));
  }, days);

test.beforeEach(({ context }) => serve(context));

test("what is written is read back on the next load, with its files, and only what is let through is kept", async ({ page }) => {
  await open(page);
  expect(await read(page)).toBeNull();
  expect(await page.evaluate(() => window.k.write({ name: "Priya", email: "priya@example.com" } as State))).toBe("kept");
  expect(await putFile(page, "a")).toBe(true);
  expect(await page.evaluate(() => window.files.putKept("texts", "a", "words in it"))).toBe(true);
  expect(await page.evaluate(() => window.files.putKept("thumbs", "a", new Blob(["x"], { type: "image/webp" })))).toBe(true);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("example.com");
  await page.reload();
  await open(page);
  expect(await read(page)).toBe("Priya");
  expect(await fileText(page, "a")).toBe("words in it");
  expect(await page.evaluate(async () => [await window.files.getKept("texts", "a"), (await window.files.getKept("files", "a"))?.name, (await window.files.getKept("thumbs", "a"))?.type])).toEqual(["words in it", "report.pdf", "image/webp"]);
  await page.evaluate(() => window.files.dropKept("a"));
  expect(await fileText(page, "a")).toBeNull();
});

test("it lasts 7 days, then goes with its files: on /build, and on any page that looks", async ({ page }) => {
  for (const way of ["read", "forget"] as const) {
    await open(page);
    await read(page);
    await write(page, "Priya");
    await putFile(page, "a");
    await age(page, 6.9);
    await page.evaluate(() => window.keep.forgetStaleStart());
    expect(await read(page)).toBe("Priya");
    await age(page, 0.2);
    if (way === "read") expect(await read(page)).toBeNull();
    else await page.evaluate(() => window.keep.forgetStaleStart());
    expect(await page.evaluate(() => localStorage.getItem("exhbt-build-v1"))).toBeNull();
    await expect.poll(() => fileText(page, "a")).toBeNull();
  }
});

test("a copy from another version, or damaged, is taken out", async ({ page }) => {
  await open(page);
  for (const bad of ["{", "null", "[]", '{"v":99,"at":1,"tab":"x","state":{"name":"Old"}}', JSON.stringify({ v: 1, at: Date.now(), tab: "x", state: { nome: 1 } })]) {
    await page.evaluate((b) => localStorage.setItem("exhbt-build-v1", b), bad);
    expect(await read(page), bad).toBeNull();
    expect(await page.evaluate(() => localStorage.getItem("exhbt-build-v1"))).toBeNull();
  }
});

test("someone else signing in takes it out; signing in, or out, as the same person keeps it", async ({ page }) => {
  await open(page);
  await write(page, "Priya");
  await open(page, "priya-id");
  expect(await read(page)).toBe("Priya");
  await write(page, "Priya S");
  await open(page, null);
  expect(await read(page)).toBe("Priya S");
  // Still hers after a write while signed out.
  await write(page, "Priya Shah");
  await putFile(page, "a");
  await open(page, "sam-id");
  expect(await read(page)).toBeNull();
  await expect.poll(() => fileText(page, "a")).toBeNull();
});

test("a copy written before anybody signed in is nobody's until it is written again by whoever is", async ({ page }) => {
  const ours = () => page.evaluate(() => window.k.ours());
  await open(page);
  await write(page, "Priya");
  expect(await ours()).toBe(false);
  await open(page, "sam-id");
  expect(await read(page)).toBe("Priya");
  expect(await ours()).toBe(false);
  // Using this tab reads it, and doesn't make it theirs.
  await page.evaluate(() => window.k.takeOver());
  expect(await ours()).toBe(false);
  await write(page, "Sam");
  expect(await ours()).toBe(true);
});

test("logging out in one tab is heard in the others, with or without a copy", async ({ page, context }) => {
  for (const wrote of [true, false]) {
    await open(page, "priya-id");
    await read(page);
    if (wrote) await write(page, "Priya");
    const other = await context.newPage();
    await open(other);
    // As Log out does: every key of ours goes (forgetBrowserCopies).
    await other.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("exhbt-")).forEach((k) => localStorage.removeItem(k)));
    await expect.poll(() => page.evaluate(() => window.heard)).toContain("out");
    await other.close();
  }
});

test("a browser that won't keep a File keeps its bytes, and one that keeps nothing says so", async ({ page }) => {
  await open(page, null, () => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (v, k) {
      if ((window as unknown as { none?: boolean }).none || v instanceof Blob) throw new DOMException("Error preparing Blob/File data to be stored in object store", "UnknownError");
      return put.call(this, v, k);
    };
  });
  expect(await page.evaluate(() => window.files.holdsFiles())).toBe(true);
  expect(await putFile(page, "a")).toBe(true);
  expect(await fileText(page, "a")).toBe("words in it");
  await page.evaluate(() => void ((window as unknown as { none: boolean }).none = true));
  expect(await page.evaluate(() => window.files.holdsFiles())).toBe(false);
  expect(await putFile(page, "b")).toBe(false);
});

test("a File that can't be read, as Safari's can't once its page begins to leave, isn't taken for a browser that holds none", async ({ page }) => {
  await open(page, null, () => {
    Blob.prototype.arrayBuffer = () => Promise.reject(new DOMException("The operation was aborted.", "AbortError"));
  });
  expect(await page.evaluate(() => window.files.holdsFiles())).toBe(true);
  expect(await putFile(page, "a")).toBe(false);
});

test("two tabs: the newer one stops the older, which writes nothing until Use this tab. Clearing one clears both", async ({ page, context }) => {
  await open(page);
  await write(page, "Priya");
  const other = await context.newPage();
  await open(other);
  expect(await read(other)).toBe("Priya");
  // Only looking stops nobody.
  expect(await write(page, "Priya S")).toBe("kept");
  await expect.poll(() => other.evaluate(() => window.heard)).toEqual(["moved"]);
  expect(await write(other, "Sam")).toBe("moved");
  expect(await other.evaluate(() => window.k.takeOver()?.name)).toBe("Priya S");
  await expect.poll(() => page.evaluate(() => window.heard)).toEqual(["moved"]);
  expect(await write(page, "Late")).toBe("moved");
  expect(await write(other, "Priya Shah")).toBe("kept");
  await other.evaluate(() => window.k.clear());
  await expect.poll(() => page.evaluate(() => window.heard)).toEqual(["moved", "cleared"]);
  expect(await write(page, "Back again")).toBe("cleared");
  expect(await read(page)).toBeNull();
  // The tab in use has its copy cleared from another.
  await write(page, "New");
  await open(other);
  await read(other);
  await other.evaluate(() => window.k.clear());
  await expect.poll(() => page.evaluate(() => window.heard)).toEqual(["moved", "cleared", "cleared"]);
  expect(await write(page, "Ghost")).toBe("cleared");
  expect(await page.evaluate(() => localStorage.getItem("exhbt-build-v1"))).toBeNull();
});

test("a tab that was only opened, and writes back the answers it found, doesn't stop the one at work", async ({ page, context }) => {
  await open(page);
  await write(page, "Priya");
  const other = await context.newPage();
  await open(other);
  expect(await read(other)).toBe("Priya");
  expect(await other.evaluate(() => window.k.write({ name: "Priya" } as State))).toBe("kept");
  expect(await page.evaluate(() => window.k.write({ name: "Priya S" } as State))).toBe("kept");
  expect(await other.evaluate(() => window.k.write({ name: "Priya" } as State))).toBe("moved");
  await other.close();
});

test("the clock going back doesn't let an older tab win", async ({ page, context }) => {
  await open(page);
  await write(page, "First");
  const other = await context.newPage();
  await open(other, null, () => {
    const now = Date.now;
    Date.now = () => now() - 60_000;
  });
  await read(other);
  expect(await write(other, "Second")).toBe("kept");
  expect(await write(page, "First again")).toBe("moved");
});

test("a refresh is the same visit, a new tab isn't", async ({ page, context }) => {
  await open(page);
  expect(await page.evaluate(() => window.keep.seenThisVisit())).toBe(false);
  await open(page);
  expect(await page.evaluate(() => window.keep.seenThisVisit())).toBe(true);
  const other = await context.newPage();
  await open(other);
  expect(await other.evaluate(() => window.keep.seenThisVisit())).toBe(false);
});

test("whether a trip to Google would keep everything: the answers and every file", async ({ page }) => {
  await open(page);
  const holds = (ids: string[]) => page.evaluate((i) => window.k.holds(i), ids);
  expect(await holds([])).toBe(false);
  await write(page, "Priya");
  expect(await holds([])).toBe(true);
  expect(await holds(["a"])).toBe(false);
  await putFile(page, "a");
  expect(await holds(["a"])).toBe(true);
  expect(await holds(["a", "b"])).toBe(false);
  // After a refresh too, with nothing written since; not once the answers have outgrown the storage.
  await open(page);
  await read(page);
  expect(await holds(["a"])).toBe(true);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  expect(await write(page, "Priya S")).toBe("failed");
  expect(await holds(["a"])).toBe(false);
});

const everything = (page: Page) =>
  page.evaluate(async () => {
    const said: unknown[] = [window.k.read(), window.k.write({ name: "Priya" }), window.k.write({ name: "Priya S" })];
    said.push(await window.files.putKept("files", "a", new File(["x"], "a.pdf")), await window.files.getKept("files", "a"), await window.k.holds(["a"]));
    await window.files.dropKept("a");
    await window.files.takeOutFiles()();
    window.keep.forgetStaleStart();
    window.keep.seenThisVisit();
    window.k.takeOver();
    window.k.clear();
    let ran = 0;
    said.push(await window.keep.holdBuild(async () => void ran++), ran);
    return said;
  });

test("storage that fails at every call: the start goes on from memory and nothing throws", async ({ browser }) => {
  test.setTimeout(120_000);
  const NONE = [null, "failed", "failed", false, null, false, "ran", 1];
  const breaks: [string, () => void, unknown[]][] = [
    ["both throw when touched", () => {
      for (const s of ["localStorage", "sessionStorage", "indexedDB"]) Object.defineProperty(window, s, { get: () => { throw new DOMException("no", "SecurityError"); } });
    }, NONE],
    ["neither is there", () => {
      for (const s of ["localStorage", "sessionStorage", "indexedDB"]) Object.defineProperty(window, s, { value: undefined });
    }, NONE],
    ["full", () => {
      Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); };
      IDBObjectStore.prototype.put = () => { throw new DOMException("full", "QuotaExceededError"); };
    }, NONE],
    ["the database refuses to open", () => {
      IDBFactory.prototype.open = () => { throw new DOMException("no", "InvalidStateError"); };
    }, [null, "kept", "kept", false, null, false, "ran", 1]],
    ["the database never answers", () => {
      IDBFactory.prototype.open = () => ({}) as IDBOpenDBRequest;
    }, [null, "kept", "kept", false, null, false, "ran", 1]],
  ];
  for (const [what, before, want] of breaks) {
    const context = await browser.newContext();
    await serve(context);
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await open(page, null, before);
    expect(await everything(page), what).toEqual(want);
    expect(errors, what).toEqual([]);
    await context.close();
  }
});

test("looking for files in a browser that never had any leaves no database behind", async ({ page }) => {
  await open(page);
  await page.evaluate(async () => {
    await window.files.getKept("files", "a");
    await window.files.dropKept("a");
    await window.files.takeOutFiles()();
  });
  expect(await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))).toEqual([]);
});

test("files taken out for Delete account go back when it doesn't go through", async ({ page }) => {
  await open(page);
  await putFile(page, "a");
  await putFile(page, "b");
  await page.evaluate(() => void ((window as unknown as { back: () => Promise<void> }).back = window.files.takeOutFiles()));
  await expect.poll(() => fileText(page, "a")).toBeNull();
  await page.evaluate(() => (window as unknown as { back: () => Promise<void> }).back());
  expect(await fileText(page, "a")).toBe("words in it");
  expect(await fileText(page, "b")).toBe("words in it");
});

for (const locks of [true, false]) {
  test(`one tab builds at a time, ${locks ? "by the browser's own lock" : "where the browser has no locks"}`, async ({ page, context }) => {
    const none = () => Object.defineProperty(navigator, "locks", { value: undefined });
    const other = await context.newPage();
    for (const p of [page, other]) await open(p, null, locks ? undefined : none);
    const begin = (p: Page) =>
      p.evaluate(() => {
        const w = window as unknown as { done: () => void; end: Promise<string>; began: boolean };
        w.began = false;
        w.end = window.keep.holdBuild(() => ((w.began = true), new Promise<void>((r) => (w.done = r))));
      });
    const began = (p: Page) => p.evaluate(() => (window as unknown as { began: boolean }).began);
    const end = (p: Page) => p.evaluate(() => (window as unknown as { end: Promise<string> }).end);
    // Both at once: one builds.
    await Promise.all([begin(page), begin(other)]);
    await expect.poll(async () => [await began(page), await began(other)].filter(Boolean).length).toBe(1);
    const [on, off] = (await began(page)) ? [page, other] : [other, page];
    expect(await end(off)).toBe("busy");
    // Still held after the note's few seconds, because it is renewed.
    if (!locks) await page.waitForTimeout(9_000);
    await begin(off);
    expect(await end(off)).toBe("busy");
    await on.evaluate(() => (window as unknown as { done: () => void }).done());
    expect(await end(on)).toBe("ran");
    // Its turn now, and an error in the build lets go too.
    expect(await off.evaluate(() => window.keep.holdBuild(() => Promise.reject(new Error("the build broke"))).catch((e: Error) => e.message))).toBe("the build broke");
    await begin(off);
    await expect.poll(() => began(off)).toBe(true);
    // The tab closing lets go: at once with a lock, after a few seconds without one.
    await off.close();
    await expect.poll(async () => { await begin(on); await on.waitForTimeout(300); return began(on); }, { timeout: 15_000 }).toBe(true);
  });
}
