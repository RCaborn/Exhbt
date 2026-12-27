/**
 * Draws the affiliate kit's pictures (scripts/kit/README.md, decision 0063).
 *
 *   npm run kit                             all of them again: public/kit/, public/kit/small/ and lib/kit/pieces.json
 *   npm run kit -- geography,nan            only these; the others stay as they are
 *   npm run kit -- --look <folder> [ids]    to look at: PNG files with a made-up affiliate's address on them. The site's files stay as they are
 *
 * The pictures in the site have empty room for the address and the QR code, because each affiliate's own go there. Where that
 * room is stands in pieces.json. It says what doesn't fit (a headline over the strip, words past the edge) and then ends with 1.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, type Page } from "playwright";
import sharp, { type Sharp } from "sharp";
import { ENTITLEMENTS, priceEach } from "../../lib/entitlements";
import { LIMITS } from "../../lib/exhbt/blocks";
import { CHANGE_OF_MIND_DAYS } from "../../lib/legal";
import { QR_BOX, qrPath } from "../../lib/qr";

const ROOT = process.cwd(),
  HERE = path.join(ROOT, "scripts/kit"),
  FILE = path.join(ROOT, "lib/kit/pieces.json"),
  says = { premium: priceEach("premium"), max: priceEach("max"), projects: ENTITLEMENTS.premium.exhbts, words: LIMITS.totalWords, days: CHANGE_OF_MIND_DAYS };
// The drawings are plain scripts, and read this as they load.
process.env.KIT = JSON.stringify({ says, code: { box: QR_BOX, path: qrPath("https://exhbt.co.uk/with/maya") } });

type Slot = { is: string; x: number; y: number; w: number; h: number; room: number; size: number; two: number; turned?: string };
type Drawing = {
  id: string;
  /** A picture's shapes, where they aren't the usual three. */
  shapes?: string[];
  /** Nothing round it: the ground stays see-through. */
  clear?: boolean;
  /** Words in the drawing run over its edges on purpose. */
  bleeds?: boolean;
  css?: string;
  /** Drawn from beginning to end by the piece itself; the others stand in the frame every course has. */
  html?: (shape: string, link: string) => string;
} & Record<string, unknown>;
type Frame = { LINK: string; course: (p: Drawing, shape: string, link?: string, lines?: number) => string; page: (inner: string, css: string) => string };
type Drawn = { file: Buffer; w: number; h: number; slots: Slot[]; did: string; says: string; faults: string[] };

const load = createRequire(path.join(HERE, "draw.ts")),
  frame = load("./frame.cjs") as Frame,
  all = readdirSync(path.join(HERE, "pieces"))
    .sort()
    .flatMap((f) => load(`./pieces/${f}`) as Drawing[]);

/** One picture in one shape. `bare` leaves the address and the code out. */
async function draw(page: Page, p: Drawing, shape: string, bare: boolean): Promise<Drawn> {
  const show = async (html: string) => {
    const size = /id="k" style="width:(\d+)px;height:(\d+)px/.exec(html);
    if (size) await page.setViewportSize({ width: +size[1]!, height: +size[2]! });
    await page.setContent(frame.page(html, p.css ?? ""), { waitUntil: "load" });
    await page.evaluate(async () => {
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
      await document.fonts.ready;
    });
  };
  await show(p.html ? p.html(shape, frame.LINK) : frame.course(p, shape));
  if (!p.html) {
    // The drawing starts under the headline, however many lines that came to.
    const lines = await page.evaluate(() => {
      const h = document.querySelector("h1")!;
      return Math.round(h.getBoundingClientRect().height / (parseFloat(getComputedStyle(h).fontSize) * 0.94));
    });
    await show(frame.course(p, shape, frame.LINK, lines));
    // A poster's closing line stands beside the code, so a long one gets smaller until it is one line.
    if (shape === "a4")
      await page.evaluate(() => {
        const e = document.querySelector<HTMLElement>(".foot .end");
        for (let s = 66; e && e.getBoundingClientRect().height > s * 1.2 && s > 50; ) e.style.fontSize = `${(s -= 1)}px`;
      });
  }
  const seen = await page.evaluate((bleeds) => {
    const k = document.getElementById("k")!.getBoundingClientRect(),
      faults: string[] = [],
      headline = document.querySelector("h1"),
      strip = document.querySelector(".cv"),
      foot = document.querySelector(".foot");
    if (headline && strip && headline.getBoundingClientRect().bottom > strip.getBoundingClientRect().top) faults.push("the headline runs over the strip");
    for (const e of document.querySelectorAll("h1,.end,.cost,.bar span,.cv b,[data-t]")) {
      const r = e.getBoundingClientRect(),
        words = (e.textContent ?? "").slice(0, 40);
      if (r.right > k.right - 20 || r.left < k.left || r.bottom > k.bottom) faults.push(`past the edge: ${words}`);
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline") faults.push(`too wide: ${words}`);
    }
    for (const e of document.querySelectorAll(".art text")) {
      const r = e.getBoundingClientRect();
      if (!bleeds && r.width && (r.right > k.right - 10 || r.left < k.left + 6)) faults.push(`drawn past the edge: ${(e.textContent ?? "").slice(0, 40)}`);
    }
    if (foot && foot.getBoundingClientRect().bottom > k.bottom - 18) faults.push("the foot runs past the end");
    const slots = [...document.querySelectorAll<HTMLElement>("[data-slot]")].map((e) => {
      const r = e.getBoundingClientRect();
      return {
        is: e.dataset.slot!,
        x: Math.round(r.left - k.left),
        y: Math.round(r.top - k.top),
        w: Math.round(r.width),
        h: Math.round(r.height),
        room: Number(e.dataset.room ?? 0),
        two: Number(e.dataset.two ?? 0),
        size: parseFloat(getComputedStyle(e).fontSize),
        turned: e.dataset.turned,
      };
    });
    const words = [...document.querySelectorAll<HTMLElement>("h1,.cv b,.end,.cost")].map((e) => ({ is: e.tagName === "H1" ? "did" : e.tagName === "B" ? "cv" : "says", text: e.innerText.replace(/\s+/g, " ").trim() }));
    return { w: k.width, h: k.height, faults, slots, words };
  }, !!p.bleeds);
  // What is printed on it, for somebody who can't see it: the headline, and then the line from the CV, the closing line and what it costs.
  const { words, ...rest } = seen,
    did = words.find((t) => t.is === "did")?.text ?? "",
    says = [...new Set(words.filter((t) => t.is !== "did").map((t) => (t.is === "cv" ? `Your CV says “${t.text}”.` : t.text)))].join(" ");
  if (bare)
    await page.evaluate(() => {
      for (const e of document.querySelectorAll<HTMLElement>("[data-slot]"))
        if (e.dataset.slot === "qr") e.replaceChildren();
        else e.textContent = "";
    });
  return { ...rest, did, says, file: await page.locator("#k").screenshot({ omitBackground: !!p.clear }) };
}

/** The smaller of the two kinds of webp. A flat drawing is often smaller without any loss at all, and then it is kept so. */
async function webp(picture: Sharp, to: string, quality: number): Promise<void> {
  const [some, none] = await Promise.all([
    picture.clone().webp({ quality, effort: 6 }).toBuffer(),
    picture.clone().webp({ lossless: true, quality: 100, effort: 6 }).toBuffer(),
  ]);
  writeFileSync(to, none.length < some.length * 1.15 ? none : some);
}

/** Four at a time, so that a processor with four cores is busy and no more than that lies in the memory. */
async function each<T>(all: T[], work: (one: T) => Promise<void>): Promise<void> {
  const left = [...all];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let one = left.shift(); one; one = left.shift()) await work(one);
    }),
  );
}

/** What the site keeps of where the address goes: nothing that is nought or missing. */
const kept = (s: Slot) => Object.fromEntries(Object.entries(s).filter(([k, v]) => v || k === "x" || k === "y"));

async function main(): Promise<void> {
  const args = process.argv.slice(2),
    look = args[0] === "--look" ? path.resolve(args[1] ?? "kit-look") : null,
    ids = (look ? args[2] : args[0])?.split(",") ?? null,
    want = ids ? all.filter((p) => ids.includes(p.id)) : all,
    unknown = ids?.filter((id) => !all.some((p) => p.id === id)) ?? [];
  if (unknown.length) throw new Error(`There is no picture called ${unknown.join(" or ")}. There are: ${all.map((p) => p.id).join(", ")}.`);

  const jobs = want.flatMap((p) => (p.shapes ?? ["post", "story", "a4"]).map((shape) => ({ p, shape }))),
    drawn = new Map<string, Drawn>(),
    browser = await chromium.launch();
  // Post and story are 1080 across, as the apps show them; a sheet of paper is 1650, which prints at 200 dots to the inch.
  for (const sheet of [false, true]) {
    const page = await browser.newPage({ deviceScaleFactor: sheet && !look ? 1650 / 1080 : 1 });
    // A page of the disk's own, so that it may read the fonts beside this file.
    await page.goto(pathToFileURL(`${HERE}/`).href);
    page.on("pageerror", (e) => console.error("the page broke:", e.message));
    page.on("requestfailed", (r) => console.error("missing:", r.url()));
    for (const { p, shape } of jobs.filter((j) => (j.shape === "a4") === sheet)) {
      const d = await draw(page, p, shape, !look);
      drawn.set(`${p.id}-${shape}`, d);
      for (const f of d.faults) console.error(`${p.id}, ${shape}: ${f}`);
    }
    await page.close();
  }
  await browser.close();

  if (look) {
    mkdirSync(look, { recursive: true });
    for (const [name, d] of drawn) writeFileSync(path.join(look, `${name}.png`), d.file);
    console.log(`${drawn.size} pictures in ${look}`);
  } else {
    const out = path.join(ROOT, "public/kit");
    mkdirSync(path.join(out, "small"), { recursive: true });
    const pieces: Record<string, unknown>[] = [];
    await each(jobs, async ({ p, shape }) => {
      const { file } = drawn.get(`${p.id}-${shape}`)!,
        picture = p.clear ? sharp(file) : sharp(file).removeAlpha();
      await webp(picture, path.join(out, `${p.id}-${shape}.webp`), shape === "a4" ? 80 : 85);
      // Half the width for the wall. A story is only ever shown large.
      if (shape !== "story") await webp(sharp(await picture.clone().resize({ width: 540 }).png().toBuffer()), path.join(out, "small", `${p.id}-${shape}.webp`), 74);
    });
    for (const p of want) {
      const its = jobs.filter((j) => j.p === p).map(({ shape }) => [shape, drawn.get(`${p.id}-${shape}`)!] as const),
        { did, says } = its[0]![1],
        told = { ...p, did: did || undefined, says: says || undefined } as Record<string, unknown>;
      pieces.push({
        ...Object.fromEntries(["id", "set", "name", "alt", "did", "says", "tone", "of", "slide"].filter((k) => told[k] !== undefined).map((k) => [k, told[k]])),
        shapes: Object.fromEntries(its.map(([shape, { w, h, slots }]) => [shape, { w, h, slots: slots.map(kept) }])),
      });
    }
    const had = ids ? (JSON.parse(readFileSync(FILE, "utf8")) as { pieces: { id: string }[] }).pieces : [],
      fresh = pieces.filter((p) => !had.some((q) => q.id === p.id));
    writeFileSync(FILE, `${JSON.stringify({ says, pieces: [...had.map((q) => pieces.find((p) => p.id === q.id) ?? q), ...fresh] }, null, 1)}\n`);
    console.log(`${drawn.size} pictures of ${want.length} pieces drawn again`);
  }
  if ([...drawn.values()].some((d) => d.faults.length)) process.exitCode = 1;
}

void main();
