/*
 * The fall of /go/zoom (Zoom.tsx): the scroll drives one camera move from the full stop of a CV's line into the project
 * behind it, and back out to the page that project is on. ZoomHand asks for this file once the page is up.
 *
 * One canvas, WebGL written by hand, draws two things: a dark shape with round corners, and the 12,000 test planets. The
 * shape is the full stop while it is a circle, all of space once it is wider than the window, and Alex's page when its edges
 * come back in. So the dot and the page are the same ink and nothing is cut. Every planet is one point whose two places (in
 * space, and on the graph) go to the graphics card once; each frame sends a handful of numbers and no more.
 *
 * Where the scroll is decides everything but the twinkle, so scrolling back plays it backwards, and the page's own scroll is
 * never held or changed. The dots are read out of the paths the server drew, so the counts are the example's and this file
 * carries no rows. Nothing runs while the stage is out of the window or the tab is hidden.
 */

/** How many screens of scroll the fall takes (zoom.css gives the section that height). */
const RUN = 4;
/** Where each part of it starts and ends, in screens. */
const AT = {
  dive: [0, 1],
  order: [1.7, 2.2],
  found: [2.72, 2.95],
  pull: [3.2, 3.8],
} as const;

const SHAPE = `precision highp float;uniform vec2 c,h;uniform float r;uniform vec3 ink;
void main(){vec2 q=abs(gl_FragCoord.xy-c)-h+r;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;float a=clamp(.5-d,0.,1.);gl_FragColor=vec4(ink*a,a);}`;
const FILL = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
/* a: the place in space, and how near. b: the place on the graph. k: which filter found it, and a number of its own.
   In space one star in seven is mint, by that number and not by its kind, so the sky gives away nothing the search finds. */
const DOTS = `attribute vec3 a;attribute vec2 b,k;uniform vec2 res,mid,ext;uniform vec4 g;uniform float dpr,t,fly,order,found,S;uniform vec3 many,strong,missed;
varying vec3 col;varying float size;
void main(){float n=k.y;
float e=clamp(order*2.5-n*1.5,0.,1.);e=e*e*(3.-2.*e);
float f=clamp(found*1.6-b.x*.6,0.,1.);f=f*f*(3.-2.*f);
vec2 sp=mid+a.xy*ext*(1.+(fly-1.)*(.35+a.z))+vec2(sin(t*(.15+n*.2)+n*40.),cos(t*(.12+n*.17)+n*70.))*(4.+10.*a.z);
vec2 pl=g.xy+b*g.zw,d=pl-sp;
vec2 at=mix(sp,pl,e)+vec2(-d.y,d.x)*sin(3.14159*e)*(n-.5)*.35;
float only=step(.5,k.x)*step(k.x,1.5),miss=step(1.5,k.x);
size=mix(mix(.9,3.,a.z*a.z),(2.25+.65*only*f)*S*(1.+.7*only*sin(3.14159*f)),e);
vec3 shade=mix(mix(many,missed,max(miss,only)),strong,only*f);
col=mix(mix(vec3(1.),strong,step(.86,fract(n*7.))*.85)*mix(.45,1.,a.z)*(.7+.3*sin(t*(1.+n*2.)+n*100.)),shade,e);
gl_Position=vec4(at.x*dpr/res.x*2.-1.,1.-at.y*dpr/res.y*2.,0.,1.);gl_PointSize=size*dpr+1.5;}`;
const DOT = `precision highp float;uniform vec2 c,h;uniform float r,dpr,show;varying vec3 col;varying float size;
void main(){float w=size*dpr;float a=clamp(w*.5-length(gl_PointCoord-.5)*(w+1.5)+.5,0.,1.);
vec2 q=abs(gl_FragCoord.xy-c)-h+r;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;
a*=clamp(-d-1.,0.,1.)*show;gl_FragColor=vec4(col*a,a);}`;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before `a`, 1 after `b`, and eased between. */
const ease = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

/** The same "random" numbers in every browser, so everybody falls through the same sky. */
function numbers(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Every dot the server drew: its place in the drawing's box and its kind. A path is "M x y h0" then "m dx dy h0" for each. */
function dotsOf(plot: HTMLElement) {
  const box = plot.querySelector("svg")!.viewBox.baseVal, out: number[] = [], next = numbers(2026);
  plot.querySelectorAll("path").forEach((path, kind) => {
    const n = path.getAttribute("d")!.match(/-?\d+/g)!.map(Number);
    for (let i = 0, x = 0, y = 0; i < n.length; i += 3) {
      x += n[i]!;
      y += n[i + 1]!;
      // Kinds come in the order they are drawn: missed (2) under both (0) under only (1).
      out.push(next() * 2 - 1, next() * 2 - 1, next(), x / box.width, y / box.height, [2, 0, 1][kind]!, next());
    }
  });
  return new Float32Array(out);
}

/** Starts the fall. Returns what stops it and puts the still back, or nothing where it can't be drawn. */
export function fall(section: HTMLElement): (() => void) | undefined {
  const q = <T extends HTMLElement>(s: string) => section.querySelector<T>(s)!;
  const stage = q("[data-stage]"), first = q("[data-first]"), dot = q("[data-dot]"), hint = q(".go-zoom-hint"), canvas = q<HTMLCanvasElement>("[data-sky]");
  const page = q("[data-page]"), plot = q("[data-plot]"), end = q("[data-end]");
  const beats = [...section.querySelectorAll<HTMLElement>("[data-beat]")];
  const parts = (name: string) => [...section.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)];
  const bar = section.closest(".front")?.querySelector<HTMLElement>(".front-bar");
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" });
  // One that was lost stays lost: a canvas has one context for good.
  if (!gl || gl.isContextLost()) return;

  /** A program, with its attributes at the places the drawing gives them: in the order they are named. */
  const program = (vs: string, fs: string, ...attributes: string[]) => {
    const made = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      gl.attachShader(made, sh);
    }
    attributes.forEach((name, i) => gl.bindAttribLocation(made, i, name));
    gl.linkProgram(made);
    return gl.getProgramParameter(made, gl.LINK_STATUS) ? made : null;
  };
  const shape = program(FILL, SHAPE, "p"), dots = program(DOTS, DOT, "a", "b", "k");
  if (!shape || !dots) return;
  const names = (p: WebGLProgram, list: string) => Object.fromEntries(list.split(" ").map((n) => [n, gl.getUniformLocation(p, n)]));
  const us = names(shape, "c h r ink"), ud = names(dots, "res mid ext g dpr t fly order found S many strong missed c h r show");

  const data = dotsOf(plot), count = data.length / 7;
  const look = getComputedStyle(section), colour = (n: string) => rgb(look.getPropertyValue(n).trim());
  const whole = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, whole);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const points = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, points);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const colours = { ground: colour("--zoom-ground") };
  gl.useProgram(shape);
  gl.uniform3fv(us.ink!, colours.ground);
  gl.useProgram(dots);
  gl.uniform3fv(ud.many!, colour("--zoom-many"));
  gl.uniform3fv(ud.strong!, colour("--zoom-found"));
  gl.uniform3fv(ud.missed!, colour("--zoom-missed"));

  /** What the layout says, measured with nothing moved: every place is in the stage's own pixels. */
  let m: {
    w: number; h: number; safe: number; top: number; dpr: number;
    /** The full stop: its middle and its radius, and how much it swells at rest. */
    dot: [number, number, number]; swell: number;
    /** Where the page's top left corner is, and the boxes of the page and of its plot. */
    page: DOMRect; plot: DOMRect;
    /** The page as the fall first shows its graph: how much larger, and moved by how much. */
    s0: number; t0: [number, number];
  } | undefined;
  let live = false;

  /** Writes a style only when it changes, so a still frame costs the page nothing. */
  const said = new Map<HTMLElement, Record<string, string>>();
  const set = (el: HTMLElement | null | undefined, prop: "transform" | "opacity" | "visibility" | "top" | "left", v: string) => {
    if (!el) return;
    const had = said.get(el) ?? said.set(el, {}).get(el)!;
    if (had[prop] !== v) el.style[prop] = had[prop] = v;
  };
  const clear = () => {
    said.forEach((props, el) => Object.keys(props).forEach((p) => el.style.removeProperty(p)));
    said.clear();
  };

  function measure() {
    clear();
    section.setAttribute("data-live", "");
    const box = stage.getBoundingClientRect(), rel = (el: Element) => {
      const r = el.getBoundingClientRect();
      return new DOMRect(r.x - box.x, r.y - box.y, r.width, r.height);
    };
    const safe = first.offsetHeight, top = parseFloat(getComputedStyle(first).paddingTop), d = rel(dot), pg = rel(page), pl = rel(plot);
    // The fall needs its first screen, and the page at its end, whole inside the window. A short window, or type set very
    // large, doesn't have the room, and keeps the still.
    const fits = innerHeight >= 520 && rel(first.firstElementChild!).bottom <= safe + 1 && page.scrollHeight <= page.clientHeight + 1 && rel(end).bottom <= safe + 1 && pl.height >= 140;
    if (!fits) {
      section.removeAttribute("data-live");
      m = undefined;
      return;
    }
    // The hint stands just under the dot, on whichever side has room for it.
    const cv = rel(hint.parentElement!), flip = d.x - cv.x + hint.offsetWidth + 8 > cv.width;
    hint.toggleAttribute("data-flip", flip);
    set(hint, "left", `${d.x + d.width / 2 - cv.x + (flip ? -hint.offsetWidth - 3 : 3)}px`);
    // It swells to the right of its own left edge and no higher than its line, so it never covers a letter.
    const swell = clamp(d.width * 4.5, 11, 16);
    set(hint, "top", `${d.bottom - cv.y + swell + 3}px`);
    // From the finding down to the line under the graph is what the fall shows first, as large as the window has room for.
    const from = rel(parts("found")[0]!).top, to = Math.max(rel(parts("under")[0]!).bottom, rel(plot.parentElement!).bottom), inner = pl.width + 20;
    const s0 = clamp(Math.min((box.width - 20) / inner, (safe - top - 20) / (to - from)), 1, 1.3);
    const t0: [number, number] = [box.width / 2 - s0 * (pl.x + pl.width / 2 - 8), (top + safe) / 2 - (s0 * (from + to)) / 2];
    const dpr = Math.min(devicePixelRatio || 1, 2);
    m = { w: box.width, h: box.height, safe, top, dpr, dot: [d.x + d.width / 2, d.y + d.height / 2, d.width / 2], swell, page: pg, plot: pl, s0, t0 };
    canvas.width = Math.round(m.w * dpr);
    canvas.height = Math.round(m.h * dpr);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    // The words over the drift stand in the middle; those over the graph stand on it, where the finding will.
    // They start where the page's own words will, so the finding takes their place without a step to one side.
    beats.forEach((b) => set(b, "left", `${Math.max(16, t0[0] + s0 * rel(parts("found")[0]!).x)}px`));
    set(beats[0], "top", `${top + (safe - top) * 0.45 - beats[0]!.offsetHeight / 2}px`);
    set(beats[1], "top", `${Math.max(12, t0[1] + s0 * (pl.y - 26) - beats[1]!.offsetHeight)}px`);
  }

  /** How far down the fall the scroll is, in screens, and where the camera has got to: it follows the scroll softly. */
  let want = 0, now = 0, last = 0, frame = 0, seen = true;
  const began = performance.now();
  const where = () => {
    const r = section.getBoundingClientRect();
    want = m ? clamp(-r.top / (r.height - m.h)) * RUN : 0;
  };

  /** The full stop breathes while nobody has scrolled: it swells to a porthole, shows its stars, and goes back. */
  const breath = (t: number) => {
    const at = (t + 4.4) % 5.2;
    return ease(0, 0.7, at) * (1 - ease(2.5, 3, at));
  };

  function draw(time: number) {
    frame = 0;
    if (!m) return;
    const dt = Math.min(64, time - last);
    last = time;
    now = Math.abs(want - now) < 0.0004 ? want : mix(now, want, 1 - Math.exp(-dt / 95));
    const s = now, t = (time - began) / 1000, { w, h, safe, top, dpr } = m;
    const u = clamp(s / AT.dive[1]), mid: [number, number] = [w / 2, (top + safe) / 2];

    // The dive. The zoom grows by the same share for each bit of scroll, and the dot comes to the middle as it grows.
    const [x0, y0, r0] = m.dot, cover = Math.hypot(Math.max(mid[0], w - mid[0]), Math.max(mid[1], h - mid[1])) * 1.2;
    const z = Math.exp(Math.log(cover / r0) * u ** 1.3), to = ease(0, 0.5, u), x = mix(x0, mid[0], to), y = mix(y0, mid[1], to);
    const swell = (1 - ease(0, 0.06, u)) * breath(t) * m.swell, r = r0 * z + swell;
    const paper = 1 - ease(Math.log(30), Math.log(170), Math.log(z));
    set(first, "transform", u ? `translate(${x - z * x0}px,${y - z * y0}px) scale(${z})` : "none");
    set(first, "opacity", paper.toFixed(3));
    set(first, "visibility", paper ? "visible" : "hidden");
    set(bar, "opacity", (1 - ease(0.08, 0.25, u) + ease(3.72, 3.9, s)).toFixed(3));
    set(bar, "visibility", u > 0.25 && s < 3.72 ? "hidden" : "visible");

    // Out again: the page shrinks to its place, and the dark's edges come in from beyond the window to be its card.
    const out = ease(AT.pull[0], AT.pull[1], s), S = mix(m.s0, 1, out), tx = m.t0[0] * (1 - out), ty = m.t0[1] * (1 - out);
    set(page, "transform", `translate(${tx + (S - 1) * m.page.x}px,${ty + (S - 1) * m.page.y}px) scale(${S})`);
    const card = [mix(-40, tx + S * m.page.x, out), mix(-40, ty + S * m.page.y, out), 0, 0];
    card[2] = mix(w + 40, tx + S * m.page.right, out) - card[0]!;
    card[3] = mix(h + 40, ty + S * m.page.bottom, out) - card[1]!;
    const dark = s < 1 ? [x - r + swell, y - r, 2 * r, 2 * r, r] : [...card, 22 * out];

    const show = (name: string, v: number) => parts(name).forEach((el) => set(el, "opacity", v.toFixed(3)));
    set(beats[0], "opacity", (ease(0.92, 1.05, s) * (1 - ease(1.58, 1.7, s))).toFixed(3));
    set(beats[1], "opacity", (ease(2.05, 2.18, s) * (1 - ease(2.62, 2.72, s))).toFixed(3));
    show("axes", ease(1.95, 2.15, s));
    show("usual", ease(2.15, 2.3, s));
    show("found", ease(2.75, 2.88, s));
    show("only", ease(2.85, 3, s));
    show("under", ease(2.9, 3.05, s));
    show("chrome", ease(3.3, 3.65, s));
    const ended = ease(3.55, 3.8, s);
    set(end, "opacity", ended.toFixed(3));
    set(end, "visibility", ended > 0.01 ? "visible" : "hidden");

    // WebGL counts from the bottom left, in the canvas's own pixels.
    const c = [(dark[0]! + dark[2]! / 2) * dpr, canvas.height - (dark[1]! + dark[3]! / 2) * dpr], half = [(dark[2]! / 2) * dpr, (dark[3]! / 2) * dpr];
    // Where the dark covers the whole window it is one clear, and where it is small only its own box is drawn: a full stop
    // at rest costs a few pixels a frame.
    const ink = colours.ground, all = dark[0]! <= 0 && dark[1]! <= 0 && dark[0]! + dark[2]! >= w && dark[1]! + dark[3]! >= h && !dark[4];
    gl!.disable(gl!.SCISSOR_TEST);
    gl!.clearColor(all ? ink[0] : 0, all ? ink[1] : 0, all ? ink[2] : 0, all ? 1 : 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    if (dark[2]! > 0.1) {
      if (!all) {
        gl!.enable(gl!.SCISSOR_TEST);
        gl!.scissor(Math.floor(c[0]! - half[0]!) - 2, Math.floor(c[1]! - half[1]!) - 2, Math.ceil(2 * half[0]!) + 4, Math.ceil(2 * half[1]!) + 4);
        gl!.useProgram(shape);
        gl!.bindBuffer(gl!.ARRAY_BUFFER, whole);
        gl!.enableVertexAttribArray(0);
        gl!.vertexAttribPointer(0, 2, gl!.FLOAT, false, 0, 0);
        gl!.disableVertexAttribArray(1);
        gl!.disableVertexAttribArray(2);
        gl!.uniform2fv(us.c!, c);
        gl!.uniform2fv(us.h!, half);
        gl!.uniform1f(us.r!, dark[4]! * dpr);
        gl!.drawArrays(gl!.TRIANGLES, 0, 3);
      }

      gl!.useProgram(dots);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, points);
      [3, 2, 2].reduce((off, size, i) => {
        gl!.enableVertexAttribArray(i);
        gl!.vertexAttribPointer(i, size, gl!.FLOAT, false, 28, off);
        return off + size * 4;
      }, 0);
      gl!.uniform2f(ud.res!, canvas.width, canvas.height);
      gl!.uniform2fv(ud.mid!, mid);
      gl!.uniform2f(ud.ext!, w * 0.7, h * 0.7);
      gl!.uniform4f(ud.g!, tx + S * m.plot.x, ty + S * m.plot.y, S * m.plot.width, S * m.plot.height);
      gl!.uniform1f(ud.dpr!, dpr);
      gl!.uniform1f(ud.t!, t);
      gl!.uniform1f(ud.fly!, 0.8 + 0.2 * ease(0, 1, u) + 0.12 * clamp((s - 1) / 1.2));
      gl!.uniform1f(ud.order!, clamp((s - AT.order[0]) / (AT.order[1] - AT.order[0])));
      gl!.uniform1f(ud.found!, clamp((s - AT.found[0]) / (AT.found[1] - AT.found[0])));
      gl!.uniform1f(ud.S!, S);
      gl!.uniform2fv(ud.c!, c);
      gl!.uniform2fv(ud.h!, half);
      gl!.uniform1f(ud.r!, dark[4]! * dpr);
      gl!.uniform1f(ud.show!, s < 1 ? ease(3, 12, r) : 1);
      gl!.drawArrays(gl!.POINTS, 0, count);
    }
    // Once every planet is in its place nothing moves but the camera, so the drawing waits for the scroll.
    if (now !== want || s < AT.found[1]) ask();
  }
  const ask = () => {
    if (!frame && live && seen && !document.hidden && m) frame = requestAnimationFrame(draw);
  };

  const scrolled = () => {
    where();
    ask();
  };
  /** The window as it was last measured. A phone's address bar coming and going changes neither number, so it costs nothing. */
  let size = "";
  const sized = (again = false) => {
    const is = `${document.documentElement.clientWidth}|${m ? first.offsetHeight : innerHeight}`;
    if (is === size && !again) return;
    measure();
    size = `${document.documentElement.clientWidth}|${m ? first.offsetHeight : innerHeight}`;
    where();
    now = want;
    // At once, so the frame that follows a measure never shows the parts unmoved.
    cancelAnimationFrame(frame);
    draw(performance.now());
  };
  const resize = () => sized();
  /** Paper gets the still: nothing moved, and the server's own dots. */
  const paper = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    clear();
    section.removeAttribute("data-live");
    m = undefined;
  };
  const back = () => sized(true);
  const watch = new IntersectionObserver(([e]) => {
    seen = e!.isIntersecting;
    if (seen) return ask();
    // Somebody who leaves in one jump (the End key, a link down the page) leaves the camera behind. It goes to its end at
    // once, because nothing is drawn from here on, and the header would stay as hidden as it was on the way.
    cancelAnimationFrame(frame);
    where();
    now = want;
    draw(performance.now());
  });

  const stop = () => {
    live = false;
    cancelAnimationFrame(frame);
    removeEventListener("scroll", scrolled);
    document.removeEventListener("visibilitychange", ask);
    canvas.removeEventListener("webglcontextlost", lost);
    watch.disconnect();
    removeEventListener("resize", resize);
    removeEventListener("beforeprint", paper);
    removeEventListener("afterprint", back);
    clear();
    hint.removeAttribute("data-flip");
    section.removeAttribute("data-live");
  };
  /** A phone takes the graphics card back from a tab it put away. The still has everything, so it comes back for good, with the reader where they were. */
  function lost() {
    const was = section.getBoundingClientRect(), inside = was.top < 0 && was.bottom > 0;
    stop();
    if (inside) return page.scrollIntoView({ block: "start" });
    // Past the fall: the page above them is shorter now. A browser may have seen to it already.
    requestAnimationFrame(() => {
      const moved = section.getBoundingClientRect().bottom - was.bottom;
      if (was.bottom <= 0 && Math.abs(moved) > 1) scrollBy(0, moved);
    });
  }

  live = true;
  addEventListener("scroll", scrolled, { passive: true });
  document.addEventListener("visibilitychange", ask);
  canvas.addEventListener("webglcontextlost", lost);
  watch.observe(section);
  addEventListener("resize", resize);
  addEventListener("beforeprint", paper);
  addEventListener("afterprint", back);
  // Again once the faces are here, because the dot moves when the CV's arrives.
  void document.fonts?.ready.then(() => live && sized(true));
  sized(true);

  return () => {
    stop();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
}
