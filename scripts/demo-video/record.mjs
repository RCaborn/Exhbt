// Records the demo film from the running site: node scripts/demo-video/record.mjs [wide] [tall]
// What it needs and what it makes is in scripts/demo-video/README.md.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import { CUTS, desk, over, REPORT } from "./art.mjs";
import { Camera, FPS } from "./camera.mjs";

const SITE = process.env.DEMO_SITE ?? "http://localhost:3100";
const OUT = "public/video";
/** How long one scene takes to become the next, and how long the end card stays. */
const CROSS = 0.2, END = 4.2, FADE = 0.2;

/** Puts Next's own badge away, and opens a page that is finished and still. */
const HIDE = "nextjs-portal,[data-next-badge-root],#devtools-indicator{display:none!important}";
async function open(page, path) {
  await page.goto(new URL(path, SITE).href, { waitUntil: "load", timeout: 120_000 });
  await page.addStyleTag({ content: HIDE });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}
const go = (page) => page.locator(".start-go").click();

/** Each scene is filmed in turn, in one browser window, and says its own captions. */
const SCENES = {
  async file({ page, film }) {
    await page.setContent(desk(film.touch));
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    const cam = await film("file");
    cam.say("Start with work you’ve already done.", "A finished report lies open: four pages on forecasting power demand, with a graph and a table of results. It is an example, and only the name and degree are real.");
    await cam.roll(4, (_, t) => page.evaluate((t) => window.__at(t), t));
  },

  async questions({ page, film }) {
    await open(page, "/build");
    await page.locator(".start[data-ready]").waitFor({ state: "attached", timeout: 60_000 });
    await page.waitForTimeout(800);
    const cam = await film("questions");
    cam.say("Answer five short questions.", "On the Build your exhbt page the name Alex McNeil is typed in, and it appears on the page behind. Next comes where they’re heading: data.");
    if (!cam.touch) Object.assign(cam.pointer, { x: 1010, y: 560 });
    await cam.roll(0.3);
    await cam.press("#start-name", 0.7);
    await cam.type("Alex McNeil");
    await cam.roll(0.4);
    await cam.press(".start-go", 0.6);
    await cam.roll(0.7);
    await cam.press("[data-choice=heading-data]", 0.6);
    await cam.roll(0.6);
    await cam.stop();
    await go(page);
    await page.locator("#start-subject").fill("Physics");
    await page.keyboard.press("Tab");
    await page.locator("[data-choice^=year-]").first().click();
    await go(page);
  },

  async drop({ page, film }) {
    await page.getByText("Read on this device.").waitFor();
    await page.waitForTimeout(1200);
    const cam = await film("drop");
    if (cam.touch) {
      cam.say("Add the file.", "The report is chosen as the piece of work. Its first page appears on the exhbt.");
      await cam.roll(0.7);
      await cam.press(".start-go", 0, async (tap) => {
        const chooser = page.waitForEvent("filechooser");
        await tap();
        await (await chooser).setFiles(resolve(REPORT));
      });
    } else {
      cam.say("Drop in the file.", "The report is dropped in as the piece of work. Its first page appears on the exhbt.");
      const data = { items: [], files: [resolve(REPORT)], dragOperationsMask: 1 };
      const drag = (type) => cam.cdp.send("Input.dispatchDragEvent", { type, x: cam.pointer.x, y: cam.pointer.y, data });
      const at = await cam.middle("text=Drop a file or a folder here");
      Object.assign(cam.pointer, { x: 420, y: 740, shown: 1, carries: REPORT.split("/").pop() });
      const from = { x: 420, y: 740 };
      await drag("dragEnter");
      await cam.roll(1.3, async (t) => {
        Object.assign(cam.pointer, { x: from.x + (at.x - 60 - from.x) * t, y: from.y + (at.y - from.y) * t });
        await drag("dragOver");
      });
      await cam.roll(0.3, () => drag("dragOver"));
      cam.pointer.carries = "";
      await drag("drop");
    }
    await cam.roll(0.5);
    await cam.until(() => page.locator(".start-file[data-status=ready]").count());
    await cam.roll(1.9);
    await cam.stop();
  },

  async build({ page, film }) {
    await go(page);
    await page.getByText("I’ll pick a link later").click();
    await page.locator("#start-email").fill(`film${Date.now()}@example.com`);
    await go(page);
    const link = page.locator('a[href*="/auth/dev"]');
    await link.waitFor({ timeout: 60_000 });
    // The development site has no AI, only a stand-in. The draft is never answered, so none of its words are filmed.
    await page.route("**/api/exhbts/draft", () => undefined);
    await open(page, await link.getAttribute("href"));
    await page.locator(".start-leaf > i").first().waitFor({ state: "attached", timeout: 60_000 });
    const cam = await film("build");
    // The file is stored at this machine's pace, so the clock goes slowly until it is, and most of the numbers are marked on film.
    await cam.until(() => page.getByText("Writing up your project").count(), 250);
    cam.say("Exhbt reads it, marks the numbers and writes your project.", "The building screen goes down the report and marks the numbers it finds in mint, while it says Writing up your project.");
    await cam.roll(4.6);
    await cam.stop();
  },

  async project({ page, film }) {
    await open(page, "/demo/power-demand");
    await page.waitForTimeout(800);
    const cam = await film("project");
    const top = (words, room) =>
      page.evaluate(([words, room]) => {
        const all = [...document.querySelectorAll("main h1, main h2, main h3, main p, main dt, main span, main b")];
        const el = all.find((e) => e.textContent.trim().startsWith(words) && e.getClientRects().length);
        if (!el) throw new Error(`Not on the page: ${words}`);
        return Math.max(0, el.getBoundingClientRect().top + scrollY - room);
      }, [words, room]);
    cam.say("A finished example: the question, then each step.", "A finished example project by Alex McNeil. It asks: can a heat-loss model sharpen next-day forecasts of power demand? The steps run down a line below it.");
    await cam.roll(1.6);
    // A phone's first screen stops short of the steps.
    if (cam.touch) await cam.scroll(await top("Can a heat-loss model", 76), 1.1);
    await cam.roll(3);
    cam.say("Then the result, with its graph.", "The line leads to the result, error down from 4.1% to 2.6%, and a bar graph of three forecasts.");
    await cam.scroll(await top("Error down from", cam.touch ? 110 : 130), 1.3);
    await cam.roll(2.5);
    cam.say("Then what else you found, and what you’d do next.", "Below the graph are more findings, what Alex would do next and the skills used.");
    await cam.scroll(await top("More findings", cam.touch ? 110 : 130), 1.3);
    await cam.roll(2.4);
  },

  async looks({ page, film }) {
    await open(page, "/demo");
    await page.waitForTimeout(800);
    const cam = await film("looks");
    cam.say("It sits on your exhbt, with the rest of your work.", "Alex’s exhbt, the page the project belongs to: a name, a degree and four projects as tiles.");
    if (!cam.touch) Object.assign(cam.pointer, { x: 1060, y: 420, shown: 1 });
    await cam.roll(1);
    await cam.scroll(cam.touch ? 330 : 175, 1.3);
    await cam.roll(1.2);
    cam.say("Change the look. One is free, the rest need a paid plan.", "In the row of looks at the foot of the page, Night is pressed and the whole page turns dark. Then Gallery is pressed, and it turns red with much larger type.");
    for (const look of ["Night", "Gallery"]) {
      const target = `.front-looks a[aria-label^="${look}"]`;
      await cam.press(target, 0.8);
      await cam.until(() => page.locator(`${target}[aria-current]`).count());
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await cam.roll(1.5);
    }
  },
};

const time = (s) => new Date(Math.round(s * 1000)).toISOString().slice(11, 23);
const ffmpeg = (args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args].map(String), { stdio: "inherit" });

const BT709 = ["-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];

async function record(browser, name) {
  const cut = CUTS[name], [w, h] = cut.out, dir = mkdtempSync(join(tmpdir(), `exhbt-film-${name}-`));
  const [width, height] = cut.view;
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 2, isMobile: cut.touch, hasTouch: cut.touch, locale: "en-GB", timezoneId: "Europe/London",
    // A connection of its own, so the limits by connection never stop a second go.
    extraHTTPHeaders: { "x-forwarded-for": `203.0.${Date.now() % 250}.${Math.floor(Math.random() * 250)}` },
  });
  await context.request.get(`${SITE}/dev/start?switch=on`, { maxRedirects: 0 });
  // Built before filming, so that no scene waits for it.
  for (const path of ["/build", "/demo", "/demo/power-demand", "/demo?look=night2", "/demo?look=gallery"]) await context.request.get(SITE + path, { timeout: 180_000 });

  const page = await context.newPage();
  await page.clock.install();
  const takes = [];
  const film = async (scene) => {
    const cam = new Camera(page, join(dir, scene), cut.touch);
    takes.push(cam);
    await cam.start();
    return cam;
  };
  film.touch = cut.touch;
  for (const [scene, act] of Object.entries(SCENES)) {
    await act({ page, film });
    console.log(`${name}: ${scene}, ${(takes.at(-1).frames / FPS).toFixed(1)}s`);
  }

  let at = 0;
  const captions = [];
  for (const [i, cam] of takes.entries()) {
    const start = at - (i ? CROSS * i : 0);
    for (const c of cam.captions) captions.push({ ...c, from: start + c.frame / FPS });
    at += cam.frames / FPS;
  }
  const body = at - CROSS * (takes.length - 1), total = body + END - CROSS;
  await context.close();

  // First the picture, one scene into the next.
  const [x, y, hw, hh] = cut.hole;
  const picture = takes.map((_, i) => `[${i}]scale=${hw}:${hh}:flags=lanczos:out_color_matrix=bt709:out_range=tv,setsar=1,format=yuv420p[s${i}]`);
  let last = "s0", sofar = takes[0].frames / FPS;
  for (let i = 1; i < takes.length; i++) {
    picture.push(`[${last}][s${i}]xfade=duration=${CROSS}:offset=${(sofar - CROSS).toFixed(4)}[x${i}]`);
    last = `x${i}`;
    sofar += takes[i].frames / FPS - CROSS;
  }
  const reel = join(dir, "reel.mp4");
  ffmpeg([...takes.flatMap((cam) => ["-framerate", FPS, "-i", join(cam.dir, "%05d.jpg")]), "-filter_complex_threads", 1, "-filter_complex", picture.join(";"), "-map", `[${last}]`, "-c:v", "libx264", "-preset", "veryfast", "-crf", 6, ...BT709, reel]);

  // Then what lies over it, as one run of stills. Given each caption as a film of its own, ffmpeg keeps them all in memory.
  const ends = captions.map((c, i) => captions[i + 1]?.from ?? body);
  const art = await browser.newPage({ viewport: { width: w, height: h } });
  await art.setContent(over(cut, captions.map((c) => c.words)));
  await art.evaluate(() => document.fonts.ready.then(() => undefined));
  // Never quite solid: a still with nothing clear in it is saved without its alpha, and ffmpeg stops where the kind of picture changes.
  const SOLID = 0.997;
  const drawn = new Set(), list = [], level = (t) => Math.round(Math.min(1, Math.max(0, t)) * 6);
  for (let f = 0; f < Math.round(total * FPS); f++) {
    const t = f / FPS, shown = Object.fromEntries(captions.map((c, i) => [`c${i}`, level(Math.min(c.from ? (t - c.from) / FADE : 1, (ends[i] - t) / FADE))]));
    shown.end = level((t - body + CROSS) / CROSS);
    const file = `over-${Object.values(shown).join("")}.png`;
    if (!drawn.has(file)) {
      await art.evaluate(([all, solid]) => Object.entries(all).forEach(([id, n]) => (document.getElementById(id).style.opacity = (n / 6) * solid)), [shown, SOLID]);
      await art.screenshot({ path: join(dir, file), omitBackground: true });
      drawn.add(file);
    }
    list.push(`file ${file}\nduration ${1 / FPS}`);
  }
  await art.close();
  writeFileSync(join(dir, "over.txt"), list.join("\n"));
  mkdirSync(OUT, { recursive: true });
  const mp4 = join(OUT, `demo-${name}.mp4`);
  ffmpeg([
    "-i", reel, "-f", "concat", "-i", join(dir, "over.txt"), "-filter_complex_threads", 1, "-filter_complex",
    `[0]tpad=stop_mode=clone:stop_duration=${END},pad=${w}:${h}:${x}:${y}:white[p];[1]fps=${FPS},scale=out_color_matrix=bt709:out_range=tv,format=yuva420p[a];[p][a]overlay=eof_action=repeat[v]`,
    "-map", "[v]", "-t", total.toFixed(3), "-r", FPS,
    "-c:v", "libx264", "-preset", "slower", "-threads", 2, "-crf", process.env.DEMO_CRF ?? 21, "-profile:v", "high", ...BT709, "-movflags", "+faststart", "-an", mp4,
  ]);

  // The picture shown before it plays: the result and its graph, as they come to rest.
  const graphAt = captions.find((c) => c.words.startsWith("Then the result")).from + 3.2;
  ffmpeg(["-ss", graphAt.toFixed(2), "-i", mp4, "-frames:v", "1", "-q:v", "4", join(OUT, `demo-${name}.jpg`)]);

  const cues = [...captions.map((c, i) => [c.from, ends[i], c.happens]), [body, total, "Build your exhbt at exhbt.co.uk. Free to build. A paid plan puts it online."]];
  writeFileSync(join(OUT, `demo-${name}.vtt`), `WEBVTT\n\n${cues.map(([from, to, words]) => `${time(from)} --> ${time(to)}\n${words}`).join("\n\n")}\n`);
  rmSync(dir, { recursive: true });
  console.log(`${mp4}: ${total.toFixed(2)}s`);
}

const asked = process.argv.slice(2);
const names = asked.length ? asked : Object.keys(CUTS);
const unknown = names.find((n) => !CUTS[n]);
if (unknown) throw new Error(`No cut called ${unknown}. There are: ${Object.keys(CUTS).join(", ")}`);
const browser = await chromium.launch();
try {
  for (const name of names) await record(browser, name);
} finally {
  await browser.close();
}
