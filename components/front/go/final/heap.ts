/**
 * /go/final: the script that gives the heap of files its weight. Final.tsx draws the heap as a group of radio buttons that
 * works without this file; here each file becomes a body that falls, lies on the others, and can be dragged and thrown.
 *
 * A file is a pill, so its body is a capsule: a line with a radius. Two capsules touch where an end of one is nearest the
 * other's line, which in the plane is always where they are closest, and gives two points when they lie flat on each other,
 * so a stack stands still. Contacts are settled by impulses, a few times over, and then what still overlaps is moved apart.
 *
 * Nothing runs while nothing moves: the loop stops when the heap is at rest, when the heap is out of view and when the tab
 * is hidden. Only transforms are written. No name typed in the field leaves the page: it becomes the words of one more file.
 */

const FREE = 0, HELD = 1, FLYING = 2, DOCKED = 3;
type Body = {
  el: HTMLElement; pick: HTMLInputElement;
  x: number; y: number; a: number; vx: number; vy: number; w: number;
  /** Half the line's length, the radius, and one over the mass and over the moment. */
  hl: number; r: number; im: number; ii: number;
  mode: number;
  /** Steps left in which a thrown file that reaches the viewfinder stays in it. */
  thrown: number;
  /** Where a flight began, and how far along it is, from 0 to 1. */
  fx: number; fy: number; fa: number; ft: number;
};
type Contact = { a: Body; b: Body | null; nx: number; ny: number; px: number; py: number; pen: number; jn: number; jt: number };

/**
 * A step is short and nothing goes faster than FAST, so two files meeting head on overlap by less than a radius in one
 * step. Past that an end would be on the far side of the other's line, and the two would be pulled through each other.
 */
const DT = 1 / 240, GRAVITY = 2600, GRIP = 0.5, FAST = 1800, FLIGHT = 0.55;

export function heap(root: HTMLElement): () => void {
  const stage = root.querySelector<HTMLElement>(".final-stage")!, zone = stage.querySelector<HTMLElement>(".final-zone")!;
  const was = stage.querySelector<HTMLElement>(".final-was")!, form = root.querySelector<HTMLFormElement>(".final-yours")!;
  const field = form.querySelector("input")!;
  const off = new AbortController(), on = { signal: off.signal };
  /** The files this width has: the narrow heap leaves some out (final.css). */
  const here = () => [...stage.querySelectorAll<HTMLElement>(".final-file")].filter((el) => el.offsetWidth);
  const files = here();
  const floor = stage.clientHeight - zone.offsetHeight - 16;
  // Still, as the stylesheet has it, where less motion is asked for, and where the files are too large to lie under the
  // viewfinder as a heap (a reader's own large text on a small phone). There the first file is put in, as without script.
  const roomy = files.reduce((sum, el) => sum + el.offsetWidth * el.offsetHeight, 0) < 0.8 * stage.clientWidth * floor;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || !roomy;
  if (!roomy && !stage.querySelector(".final-pick:checked")) stage.querySelector<HTMLInputElement>(".final-pick")!.checked = true;
  const bodies: Body[] = [], of = new Map<Element, Body>();
  let W = 0, H = 0, top = 0, foot = 0, docked: Body | null = null, mine: HTMLElement | null = null;
  let raf = 0, last = 0, owed = 0, calm = 0, seen = false, touched = false, shown = false, demo = 0, swallow = false, alone = false, turn = 0;
  let hold: { b: Body; id: number; gx: number; gy: number; tx: number; ty: number; sx: number; sy: number; moved: boolean } | null = null;

  /* ---- the field: a file of their own. It works with less motion too, where the stylesheet places the file. ---- */
  form.hidden = false;
  if (!still) stage.querySelector(".final-hint")!.textContent = "Drag another one in.";
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = field.value.trim() || field.placeholder;
    let label = mine;
    if (!label) {
      const item = stage.querySelector(".final-item")!.cloneNode(true) as HTMLElement;
      const pick = item.querySelector("input")!;
      label = item.querySelector("label")!;
      // React keeps the group's radio buttons in step among themselves, so this one has a name of its own.
      pick.id = pick.name = (label as HTMLLabelElement).htmlFor = "final-mine";
      pick.dataset.makes = "yours";
      pick.checked = false;
      pick.removeAttribute("checked");
      label.dataset.mine = "";
      label.removeAttribute("style");
      item.removeAttribute("data-wide");
      stage.append(item);
      mine = label;
    }
    label.lastElementChild!.textContent = name;
    field.blur();
    stage.scrollIntoView({ block: "nearest" });
    if (still) {
      for (const pick of stage.querySelectorAll<HTMLInputElement>(".final-pick")) pick.checked = pick === label.previousElementSibling;
      return;
    }
    // It comes up from under the floor, where the field is.
    const b = of.get(label) ?? add(label, W / 2, H + 40, 0);
    size(b);
    touched = true;
    if (b === docked) develop(b);
    else if (b.mode !== HELD) fly(b);
  }, on);
  // Theirs isn't in the group, so the browser doesn't clear the others for it, or it for them.
  stage.addEventListener("change", (e) => {
    for (const pick of stage.querySelectorAll<HTMLInputElement>(".final-pick:checked")) if (pick !== e.target) pick.checked = false;
  }, on);
  if (still) return () => off.abort();

  /* ---- bodies ---- */
  function size(b: Body) {
    const w = b.el.offsetWidth, h = b.el.offsetHeight;
    b.r = h / 2;
    b.hl = Math.max(1, w / 2 - b.r);
    const m = (w * h) / 4000;
    b.im = 1 / m;
    b.ii = 12 / (m * (w * w + h * h));
  }
  function add(el: HTMLElement, x: number, y: number, a: number): Body {
    const b: Body = { el, pick: el.previousElementSibling as HTMLInputElement, x, y, a, vx: 0, vy: 0, w: 0, hl: 1, r: 1, im: 1, ii: 1, mode: FREE, thrown: 0, fx: 0, fy: 0, fa: 0, ft: 0 };
    size(b);
    bodies.push(b);
    of.set(el, b);
    return b;
  }
  function measure() {
    const s = stage.getBoundingClientRect(), z = zone.getBoundingClientRect();
    W = stage.clientWidth;
    H = stage.clientHeight;
    top = z.top - s.top;
    foot = z.bottom - s.top;
  }
  const inZone = (b: Body) => b.y > top && b.y < foot - b.r * 0.5 && b.x > 0 && b.x < W;
  /** Where a file lies in the viewfinder: the foot of the page made from it. */
  const dockX = (b: Body) => 22 + b.hl + b.r;
  const dockY = (b: Body) => foot - 22 - b.r;

  // Nothing is chosen while the files are loose. Then each is read where the stylesheet laid it. One somebody chose before
  // this script came stays chosen: its page is put back below.
  const early = stage.querySelector(".final-pick:checked")?.nextElementSibling;
  for (const pick of stage.querySelectorAll<HTMLInputElement>(".final-pick")) pick.checked = false;
  measure();
  {
    const s = stage.getBoundingClientRect();
    for (const el of files) {
      const r = el.getBoundingClientRect();
      add(el, (r.left + r.right) / 2 - s.left, (r.top + r.bottom) / 2 - s.top, parseFloat(getComputedStyle(el).getPropertyValue("--pa")) || 0);
    }
  }
  stage.dataset.live = "";
  // Larger text, or a narrower window than the heap was laid out for: let them fall again and find their own places.
  const fits = () =>
    bodies.every((b) => {
      const reach = Math.abs(Math.cos(b.a)) * b.hl + b.r - 2;
      return b.mode !== FREE || (b.x > reach && b.x < W - reach);
    });
  function rain() {
    bodies.forEach((b, i) => {
      if (b.mode !== FREE) return;
      const reach = b.hl + b.r + 2;
      b.x = reach + Math.random() * Math.max(0, W - 2 * reach);
      b.y = -30 - (bodies.length - i) * 46;
      b.a = (Math.random() - 0.5) * 0.9;
      b.vx = b.w = 0;
      b.vy = 300;
    });
    wake();
  }
  if (!fits()) rain();
  const chosen = early && of.get(early);
  if (chosen) {
    touched = true;
    develop(chosen);
  }
  // For whoever lays the heap out again (lib/front/go-final.ts): the files fall afresh.
  stage.addEventListener("final:rain", rain, on);

  /* ---- contacts ---- */
  const pool: Contact[] = [];
  let count = 0;
  function touch(a: Body, b: Body | null, nx: number, ny: number, px: number, py: number, pen: number) {
    const c = (pool[count] ??= { a, b, nx, ny, px, py, pen, jn: 0, jt: 0 });
    count++;
    c.a = a; c.b = b; c.nx = nx; c.ny = ny; c.px = px; c.py = py; c.pen = pen; c.jn = c.jt = 0;
  }
  /** An end of `a` (at ex, ey) against the line of `b`. `flip`: the ends are b's and the line is a's, so the normal turns round. */
  function endOn(a: Body, b: Body, ex: number, ey: number, flip: boolean) {
    const line = flip ? a : b, cx = Math.cos(line.a), cy = Math.sin(line.a);
    const t = Math.max(-line.hl, Math.min(line.hl, (ex - line.x) * cx + (ey - line.y) * cy));
    const qx = line.x + cx * t, qy = line.y + cy * t;
    let dx = qx - ex, dy = qy - ey, d = Math.hypot(dx, dy);
    const reach = a.r + b.r;
    if (d >= reach) return;
    if (d < 0.01) {
      dx = line.x - (flip ? b : a).x;
      dy = line.y - (flip ? b : a).y;
      d = Math.hypot(dx, dy) || 1;
    }
    // The normal points from a to b.
    const nx = (flip ? -dx : dx) / d, ny = (flip ? -dy : dy) / d, pen = reach - Math.min(d, reach);
    // The point is on a's side of the overlap: from a's end, or from the place on a's line.
    touch(a, b, nx, ny, (flip ? qx : ex) + nx * (a.r - pen / 2), (flip ? qy : ey) + ny * (a.r - pen / 2), pen);
  }
  function collide() {
    count = 0;
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i]!;
      if (a.mode > HELD) continue;
      const ax = Math.cos(a.a) * a.hl, ay = Math.sin(a.a) * a.hl;
      // The walls and the floor. A file that is still falling in from above has no ceiling yet.
      for (let e = -1; e <= 1; e += 2) {
        const ex = a.x + ax * e, ey = a.y + ay * e;
        if (ex < a.r) touch(a, null, -1, 0, 0, ey, a.r - ex);
        if (ex > W - a.r) touch(a, null, 1, 0, W, ey, ex - (W - a.r));
        if (ey > H - a.r) touch(a, null, 0, 1, ex, H, ey - (H - a.r));
        if (ey < a.r && a.y > 0 && a.vy < 0) touch(a, null, 0, -1, ex, 0, a.r - ey);
      }
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j]!;
        if (b.mode > HELD) continue;
        const reach = a.hl + a.r + b.hl + b.r;
        if (Math.abs(a.x - b.x) > reach || Math.abs(a.y - b.y) > reach) continue;
        const bx = Math.cos(b.a) * b.hl, by = Math.sin(b.a) * b.hl;
        endOn(a, b, a.x - ax, a.y - ay, false);
        endOn(a, b, a.x + ax, a.y + ay, false);
        endOn(a, b, b.x - bx, b.y - by, true);
        endOn(a, b, b.x + bx, b.y + by, true);
      }
    }
  }
  function settle() {
    for (let n = 0; n < count; n++) {
      const c = pool[n]!, a = c.a, b = c.b;
      const rax = c.px - a.x, ray = c.py - a.y, rbx = b ? c.px - b.x : 0, rby = b ? c.py - b.y : 0;
      const bim = b ? b.im : 0, bii = b ? b.ii : 0;
      // How fast b leaves a at the point, along the normal and across it.
      let vx = (b ? b.vx - b.w * rby : 0) - (a.vx - a.w * ray), vy = (b ? b.vy + b.w * rbx : 0) - (a.vy + a.w * rax);
      const ran = rax * c.ny - ray * c.nx, rbn = rbx * c.ny - rby * c.nx;
      // Two that overlap are also asked to part, slowly, or a tall heap sinks into itself.
      let j = (Math.min(90, Math.max(0, c.pen - 1) * 24) - (vx * c.nx + vy * c.ny)) / (a.im + bim + a.ii * ran * ran + bii * rbn * rbn);
      const jn = Math.max(0, c.jn + j);
      j = jn - c.jn;
      c.jn = jn;
      push(a, b, c.nx * j, c.ny * j, rax, ray, rbx, rby);
      // Friction, as far as the press allows.
      const tx = -c.ny, ty = c.nx;
      vx = (b ? b.vx - b.w * rby : 0) - (a.vx - a.w * ray);
      vy = (b ? b.vy + b.w * rbx : 0) - (a.vy + a.w * rax);
      const rat = rax * ty - ray * tx, rbt = rbx * ty - rby * tx;
      j = -(vx * tx + vy * ty) / (a.im + bim + a.ii * rat * rat + bii * rbt * rbt);
      const most = GRIP * c.jn, jt = Math.max(-most, Math.min(most, c.jt + j));
      j = jt - c.jt;
      c.jt = jt;
      push(a, b, tx * j, ty * j, rax, ray, rbx, rby);
    }
  }
  function push(a: Body, b: Body | null, jx: number, jy: number, rax: number, ray: number, rbx: number, rby: number) {
    a.vx -= jx * a.im;
    a.vy -= jy * a.im;
    a.w -= a.ii * (rax * jy - ray * jx);
    if (!b) return;
    b.vx += jx * b.im;
    b.vy += jy * b.im;
    b.w += b.ii * (rbx * jy - rby * jx);
  }

  /* ---- a step ---- */
  function step() {
    for (const b of bodies) {
      if (b.mode === FREE) b.vy += GRAVITY * DT;
      else if (b.mode === HELD && hold) {
        // The hand pulls the point it took hold of, so a file hangs and swings from it.
        const c = Math.cos(b.a), s = Math.sin(b.a), rx = c * hold.gx - s * hold.gy, ry = s * hold.gx + c * hold.gy;
        let wx = (hold.tx - b.x - rx) * 22, wy = (hold.ty - b.y - ry) * 22;
        const speed = Math.hypot(wx, wy);
        if (speed > FAST) {
          wx *= FAST / speed;
          wy *= FAST / speed;
        }
        const dx = wx - (b.vx - b.w * ry), dy = wy - (b.vy + b.w * rx);
        const k11 = b.im + b.ii * ry * ry, k12 = -b.ii * rx * ry, k22 = b.im + b.ii * rx * rx, det = k11 * k22 - k12 * k12;
        const jx = (k22 * dx - k12 * dy) / det, jy = (k11 * dy - k12 * dx) / det;
        b.vx += jx * b.im;
        b.vy += jy * b.im;
        b.w = (b.w + b.ii * (rx * jy - ry * jx)) * 0.95;
      }
    }
    collide();
    // Often enough for the floor to be felt at the top of the heap.
    for (let i = 0; i < 16; i++) settle();
    let most = 0;
    for (const b of bodies) {
      if (b.mode > HELD) continue;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > FAST) {
        b.vx *= FAST / speed;
        b.vy *= FAST / speed;
      }
      // What is nearly at rest comes to rest.
      if (speed < 14 && Math.abs(b.w) < 0.6 && b.mode === FREE) {
        b.vx *= 0.9;
        b.vy *= 0.9;
        b.w *= 0.9;
      }
      b.w *= 0.995;
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      b.a += b.w * DT;
      most = Math.max(most, speed + Math.abs(b.w) * b.hl);
      if (b.thrown && b.mode === FREE && --b.thrown && inZone(b) && b.vy < 600) fly(b);
    }
    // What still overlaps is moved apart, a part of the way, so nothing is shot out.
    for (let n = 0; n < count; n++) {
      const c = pool[n]!, b = c.b, far = Math.min(6, Math.max(0, c.pen - 0.6)) * 0.25, sum = c.a.im + (b ? b.im : 0);
      c.a.x -= c.nx * far * (c.a.im / sum);
      c.a.y -= c.ny * far * (c.a.im / sum);
      if (b) {
        b.x += c.nx * far * (b.im / sum);
        b.y += c.ny * far * (b.im / sum);
      }
    }
    for (const b of bodies) {
      if (b.mode !== FLYING) continue;
      most = FAST;
      b.ft = Math.min(1, b.ft + DT / FLIGHT);
      const t = b.ft, e = t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2, tx = dockX(b), ty = dockY(b);
      b.x = b.fx + (tx - b.fx) * e;
      b.y = b.fy + (ty - b.fy) * e - Math.sin(Math.PI * t) * Math.min(70, Math.hypot(tx - b.fx, ty - b.fy) * 0.3);
      b.a = b.fa * (1 - e);
      if (t === 1) develop(b);
    }
    calm = most < 16 ? calm + 1 : 0;
  }
  function draw() {
    for (const b of bodies) b.el.style.transform = `translate(${(b.x - b.hl - b.r).toFixed(1)}px,${(b.y - b.r).toFixed(1)}px) rotate(${b.a.toFixed(3)}rad)`;
  }
  function frame(now: number) {
    raf = 0;
    owed += Math.min(0.05, (now - last) / 1000);
    last = now;
    let n = 0;
    // A slow phone gets fewer steps a frame, and the heap moves a little slower there.
    for (; owed >= DT && n < 10; n++, owed -= DT) step();
    if (n === 10) owed = 0;
    draw();
    // A quarter of a second with nothing moving, and the loop ends until a hand comes back.
    if (hold || calm < 60) loop();
  }
  function loop() {
    if (!raf && seen && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function wake() {
    calm = 0;
    if (!raf) last = performance.now();
    loop();
  }

  /* ---- into the viewfinder, and out of it ---- */
  function fly(b: Body) {
    if (docked && docked !== b) eject(docked);
    b.pick.checked = false;
    b.mode = FLYING;
    b.fx = b.x;
    b.fy = b.y;
    // The short way round to level.
    b.fa = Math.atan2(Math.sin(b.a), Math.cos(b.a));
    b.ft = b.vx = b.vy = b.w = b.thrown = 0;
    b.el.dataset.up = "";
    wake();
  }
  function develop(b: Body) {
    if (docked && docked !== b) eject(docked);
    docked = b;
    b.mode = DOCKED;
    b.x = dockX(b);
    b.y = dockY(b);
    b.a = 0;
    // Off and on again, so the page develops afresh when the same project comes twice running.
    stage.removeAttribute("data-dev");
    b.pick.checked = true;
    void stage.offsetWidth;
    stage.dataset.dev = "1";
    shown = true;
    // After the one that went in by itself, the heap says what a hand can do. Once a hand has done it, it says no more.
    stage.toggleAttribute("data-invite", alone);
    alone = false;
    rewrite(b.el.textContent ?? "", stage.querySelector<HTMLElement>(`.final-card[data-makes="${b.pick.dataset.makes}"] .final-q`)!);
  }
  /**
   * The file's name stands where the page's title is, in the title's own letters, and is rewritten into the question from
   * the left: what is still to come is the name's own letters, shuffled. Then the real title takes its place.
   */
  function rewrite(name: string, title: HTMLElement) {
    const my = ++turn, letters = [...name], to = title.textContent ?? "", look = getComputedStyle(title), z = zone.getBoundingClientRect(), t = title.getBoundingClientRect();
    was.style.cssText = `left:${t.left - z.left}px;top:${t.top - z.top}px;width:${t.width}px;font:${look.font};letter-spacing:${look.letterSpacing}`;
    was.textContent = name;
    const began = performance.now();
    const next = (now: number) => {
      if (my !== turn) return;
      // The name is read for a moment first.
      const p = Math.min(1, Math.max(0, (now - began - 380) / 640));
      if (p === 1) return void (stage.dataset.dev = "2");
      if (p > 0) {
        const done = Math.floor(p * to.length), long = Math.round(letters.length + (to.length - letters.length) * p);
        let rest = "";
        for (let i = done; i < long; i++) rest += to[i] === " " ? " " : letters[(i * 7 + Math.floor(now / 50)) % letters.length];
        was.textContent = to.slice(0, done) + rest;
      }
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  }
  function eject(b: Body, thrown = false) {
    if (docked === b) docked = null;
    b.pick.checked = false;
    b.mode = FREE;
    delete b.el.dataset.up;
    turn++;
    stage.removeAttribute("data-dev");
    if (!thrown) {
      b.vx = (Math.random() - 0.5) * 500;
      b.vy = -250;
      b.w = (Math.random() - 0.5) * 8;
    }
    wake();
  }

  /* ---- a hand ---- */
  const at = (e: PointerEvent) => {
    const s = stage.getBoundingClientRect();
    return [Math.max(8, Math.min(W - 8, e.clientX - s.left)), Math.max(8, Math.min(H - 8, e.clientY - s.top))] as const;
  };
  function take(b: Body) {
    if (b.mode === DOCKED) eject(b, true);
    b.mode = HELD;
    b.vx = b.vy = b.w = 0;
    b.el.dataset.up = "";
    wake();
  }
  stage.addEventListener("pointerdown", (e) => {
    const el = (e.target as Element).closest<HTMLElement>(".final-file"), b = el && of.get(el);
    if (!b || e.button || hold || b.mode === FLYING) return;
    touched = true;
    const [x, y] = at(e), c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.x, dy = y - b.y;
    hold = { b, id: e.pointerId, gx: c * dx + s * dy, gy: c * dy - s * dx, tx: x, ty: y, sx: e.clientX, sy: e.clientY, moved: false };
    el.setPointerCapture(e.pointerId);
    // The one in the viewfinder stays put until it is pulled, so a press on it doesn't undo the page.
    if (b.mode === FREE) take(b);
  }, on);
  stage.addEventListener("pointermove", (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    [hold.tx, hold.ty] = at(e);
    if (!hold.moved && Math.hypot(e.clientX - hold.sx, e.clientY - hold.sy) > 6) {
      hold.moved = true;
      if (hold.b.mode === DOCKED) take(hold.b);
    }
    if (hold.moved) stage.toggleAttribute("data-over", inZone(hold.b));
    wake();
  }, on);
  const drop = (e: PointerEvent) => {
    if (!hold || e.pointerId !== hold.id) return;
    const { b, moved } = hold;
    hold = null;
    stage.removeAttribute("data-over");
    if (b.mode !== HELD) return;
    b.mode = FREE;
    if (!moved) return void delete b.el.dataset.up;
    // It was carried, so the press that ends it chooses nothing.
    swallow = true;
    setTimeout(() => (swallow = false), 60);
    if (e.type === "pointerup" && inZone(b)) fly(b);
    else {
      delete b.el.dataset.up;
      b.thrown = 480;
    }
    wake();
  };
  stage.addEventListener("pointerup", drop, on);
  stage.addEventListener("pointercancel", drop, on);
  stage.addEventListener("click", (e) => {
    if (swallow) e.preventDefault();
    swallow = false;
  }, { capture: true, signal: off.signal });
  // A press on a file, or the arrow keys: the radio button is chosen, and its file goes up.
  stage.addEventListener("change", (e) => {
    const pick = e.target as HTMLInputElement, b = of.get(pick.nextElementSibling!);
    touched = true;
    if (b && b !== docked && b.mode === FREE) fly(b);
  }, on);
  stage.addEventListener("keydown", () => (touched = true), on);

  /* ---- in view, and the one file that goes in by itself ---- */
  const watch = new IntersectionObserver(([entry]) => {
    seen = entry!.isIntersecting;
    clearTimeout(demo);
    if (!seen) return;
    if (calm < 60) wake();
    // Once, if nobody has touched anything by then, and only while half of the heap is there to see.
    if (!touched && !shown && entry!.intersectionRatio > 0.45)
      demo = window.setTimeout(() => {
        const first = bodies[0]!;
        if (touched || shown || first.mode !== FREE || document.hidden) return;
        alone = true;
        fly(first);
      }, 2200);
  }, { threshold: [0, 0.45] });
  watch.observe(stage);
  document.addEventListener("visibilitychange", () => !document.hidden && calm < 60 && wake(), on);
  // The window changed, or larger text made the page in the viewfinder taller: the floor moves, and the files with it.
  const sized = new ResizeObserver(() => {
    const before = H;
    measure();
    // A turned tablet goes from the wide heap to the narrow one or back, which has other files in it. One that isn't drawn
    // has no size, so it can't be a body, and one that has just come falls in from above.
    const now = new Set(here());
    for (const b of [...bodies]) {
      if (now.has(b.el)) continue;
      if (hold?.b === b) hold = null;
      if (docked === b) eject(b);
      bodies.splice(bodies.indexOf(b), 1);
      of.delete(b.el);
    }
    for (const el of now) if (!of.has(el)) add(el, W * (0.25 + Math.random() * 0.5), -40 - Math.random() * 400, 0);
    for (const b of bodies) {
      size(b);
      if (b.mode === DOCKED) {
        b.x = dockX(b);
        b.y = dockY(b);
      } else b.y += H - before;
    }
    if (!fits()) rain();
    draw();
    wake();
  });
  sized.observe(stage);
  draw();

  return () => {
    off.abort();
    // And the title that is being rewritten, which asks for its own frames.
    turn++;
    watch.disconnect();
    sized.disconnect();
    clearTimeout(demo);
    cancelAnimationFrame(raf);
  };
}
