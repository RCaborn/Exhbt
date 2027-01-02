// Films a page frame by frame. The page's clock stands still between frames and goes on by one frame's worth for each picture,
// so nothing is dropped however long a picture takes. Timers and requestAnimationFrame go by Playwright's clock; CSS
// transitions and animations don't, so those are moved on by hand.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const FPS = 30;
const MS = 1000 / FPS;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** In the page: what moves its animations, and the pointer drawn over it. Playwright draws none of its own. */
function inPage(touch) {
  const held = new WeakSet();
  const root = document.createElement("div");
  root.setAttribute("aria-hidden", "true");
  root.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none;opacity:0";
  root.innerHTML = touch
    ? '<i style="position:absolute;left:-22px;top:-22px;width:44px;height:44px;border-radius:50%;box-sizing:border-box;background:rgb(14 15 18/.28);border:2px solid #fff;box-shadow:0 1px 6px rgb(14 15 18/.35)"></i>'
    : '<i style="position:absolute;left:-20px;top:-20px;width:40px;height:40px;border-radius:50%;box-sizing:border-box;border:3px solid #00755D;opacity:0"></i>' +
      '<svg width="30" height="36" viewBox="0 0 20 24" style="position:absolute;left:-3px;top:-2px;filter:drop-shadow(0 1px 2px rgb(14 15 18/.35))"><path d="M2 1.5v17l4.3-4 2.9 6.6 3-1.3-2.9-6.5h6z" fill="#0E0F12" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>' +
      '<b style="position:absolute;left:18px;top:20px;display:none;white-space:nowrap;padding:10px 16px;border-radius:14px;background:#fff;color:#0E0F12;border:1px solid #E5E6E8;box-shadow:0 8px 24px rgb(14 15 18/.16);font:600 15px Inter"></b>';
  document.documentElement.append(root);
  const ring = root.querySelector("i"), file = root.querySelector("b");
  window.__film = {
    /** `press` runs from 0 (none) to 1 (the press is over). */
    draw({ x, y, shown, press, carries }) {
      root.style.transform = `translate(${x}px,${y}px)`;
      root.style.opacity = String(shown);
      if (touch) ring.style.transform = `scale(${1.25 - 0.35 * Math.sin(Math.PI * press)})`;
      else {
        ring.style.opacity = String(press ? 1 - press : 0);
        ring.style.transform = `scale(${0.3 + press})`;
        file.style.display = carries ? "block" : "none";
        file.textContent = carries;
      }
    },
    animate(ms) {
      for (const a of document.getAnimations()) {
        // One that goes by scrolling keeps its own time, and one the page has stopped stays stopped.
        if (a.timeline !== document.timeline || (a.playState !== "running" && !held.has(a))) continue;
        const at = Number(a.currentTime ?? 0) + ms;
        const end = Number(a.effect?.getComputedTiming().endTime ?? 0);
        if (at >= end) {
          held.delete(a);
          a.finish();
          continue;
        }
        if (a.playState !== "paused") a.pause();
        held.add(a);
        a.currentTime = at;
      }
    },
  };
}

export class Camera {
  /** @param touch whether this is a phone: a dot where a thumb presses, and no arrow. */
  constructor(page, dir, touch) {
    Object.assign(this, { page, dir, touch, frames: 0, captions: [], pointer: { x: 0, y: 0, shown: 0, press: 0, carries: "" } });
    mkdirSync(dir, { recursive: true });
  }
  /** Stops the page's clock and takes hold of it. */
  async start() {
    this.cdp ??= await this.page.context().newCDPSession(this.page);
    if (!(await this.page.evaluate(() => Boolean(window.__film)))) await this.page.evaluate(inPage, this.touch);
    await this.page.evaluate(() => document.fonts.ready.then(() => undefined));
    await this.page.clock.pauseAt((await this.page.evaluate(() => Date.now())) + 60);
  }
  /** Lets the page run by itself again, for what isn't filmed. */
  stop = () => this.page.clock.resume();

  async tick() {
    await this.page.clock.runFor(MS);
    await this.page.evaluate(([ms, pointer]) => (window.__film.animate(ms), window.__film.draw(pointer)), [MS, this.pointer]);
  }
  async frame() {
    await this.tick();
    const { data } = await this.cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 95, optimizeForSpeed: true });
    writeFileSync(join(this.dir, `${String(this.frames++).padStart(5, "0")}.jpg`), Buffer.from(data, "base64"));
  }
  /** Waits for the page with its clock going, and films none of it: how long this machine takes is nobody's wait. */
  async until(there, pause = 20) {
    for (const end = Date.now() + 60_000; !(await there()); await new Promise((r) => setTimeout(r, pause))) {
      if (Date.now() > end) throw new Error("The page never got there");
      await this.tick();
    }
  }
  /** Films for `seconds`. `each` is handed how far along it is, from 0 to 1, eased. */
  async roll(seconds, each) {
    const n = Math.max(1, Math.round(seconds * FPS));
    for (let i = 1; i <= n; i++) {
      await each?.(ease(i / n), i / n);
      await this.frame();
    }
  }
  /** The words over the picture from here on, and what the caption file says is happening. */
  say(words, happens) {
    this.captions.push({ frame: this.frames, words, happens });
  }
  async middle(target) {
    const box = await this.page.locator(target).first().boundingBox();
    if (!box) throw new Error(`Nothing to point at: ${target}`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }
  async move(to, seconds) {
    const from = { ...this.pointer }, { x, y } = typeof to === "string" ? await this.middle(to) : to;
    // A little off the straight line, as a hand goes.
    const bow = Math.min(40, Math.hypot(x - from.x, y - from.y) * 0.08);
    await this.roll(seconds, async (t, flat) => {
      const off = Math.sin(Math.PI * t) * bow;
      Object.assign(this.pointer, { x: from.x + (x - from.x) * t, y: from.y + (y - from.y) * t - off, shown: this.touch ? 0 : Math.min(1, from.shown + flat * 4) });
      if (!this.touch) await this.page.mouse.move(this.pointer.x, this.pointer.y);
    });
  }
  /** Goes to something and presses it. On a phone a dot comes up where the thumb lands. `act` stands in for the press. */
  async press(target, seconds = 0.8, act) {
    const at = await this.middle(target);
    if (this.touch) {
      Object.assign(this.pointer, at);
      await this.roll(0.25, (t) => void (this.pointer.shown = t));
    } else await this.move(at, seconds);
    const press = () => (this.touch ? this.page.touchscreen.tap(at.x, at.y) : this.page.mouse.click(at.x, at.y));
    await this.roll(0.1, (_, t) => void (this.pointer.press = t * 0.3));
    await (act ? act(press) : press());
    await this.roll(0.25, (_, t) => void (this.pointer.press = 0.3 + t * 0.7));
    this.pointer.press = 0;
    if (this.touch) await this.roll(0.15, (t) => void (this.pointer.shown = 1 - t));
  }
  async type(words) {
    for (const letter of words) {
      await this.page.keyboard.type(letter);
      await this.roll(0.1);
    }
  }
  async scroll(to, seconds) {
    const from = await this.page.evaluate(() => scrollY);
    await this.roll(seconds, (t) => this.page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), from + (to - from) * t));
  }
}
