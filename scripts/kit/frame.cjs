// The frame every picture of the affiliate kit shares. A piece gives its words and draws its own picture; the frame gives the ground, the "Ad" mark, the logo,
// the line from a CV, the closing line, what it costs and the address. The address and the QR code are put in last, because they are each affiliate's own.
const path = require("path"), FONTS = `file://${path.join(__dirname, "fonts")}`;
/** What the plans cost and hold today, and the QR code of a made-up affiliate's link. draw.ts takes them from lib/ and hands them over before it reads this file. */
if (!process.env.KIT) throw new Error("Draw the kit with `npm run kit`: scripts/kit/README.md");
const { says: SAYS, code: QR } = JSON.parse(process.env.KIT);
/** The same words, never broken over two lines. */
const tied = (s) => s.replaceAll(" ", "\u00a0");

// "a4" is any of the pictures as a poster: the same drawing on a sheet's proportions, with the QR code in its foot. Shot at DPR=2.2963 it prints at 300 dots to the inch.
// Every poster is on white, whatever ground its post has: a library's printer leaves a white edge round a dark sheet, streaks it, and eats the toner.
const SHAPES = { post: { w: 1080, h: 1350 }, story: { w: 1080, h: 1920 }, a4: { w: 1080, h: 1527 } };
const MARK = (ground = "#4fe9b4", line = "#0e0f12") => `<svg viewBox="0 0 220 220" aria-hidden="true"><rect width="220" height="220" rx="55" fill="${ground}"/><path d="M50 100V65a15 15 0 0 1 15-15h35M170 120v35a15 15 0 0 1-15 15h-35" fill="none" stroke="${line}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/><circle cx="110" cy="110" r="16" fill="${line}"/></svg>`;

// One hue in two shades on three grounds. `hot` is the finding, `mid` the second shade, `faint` everything else that is a record.
const TONES = {
  ink: { bg: "#0e0f12", fg: "#ffffff", sub: "#c9cbcf", hot: "#4fe9b4", mid: "#2aaf89", faint: "rgb(255 255 255 / .34)", hair: "rgb(255 255 255 / .16)", wash: "rgb(79 233 180 / .12)" },
  mint: { bg: "#4fe9b4", fg: "#0e0f12", sub: "#0e0f12", hot: "#0e0f12", mid: "#00755d", faint: "rgb(0 80 63 / .42)", hair: "rgb(14 15 18 / .2)", wash: "rgb(0 117 93 / .12)" },
  paper: { bg: "#ffffff", fg: "#0e0f12", sub: "#3e4044", hot: "#00755d", mid: "#2aaf89", faint: "rgb(14 15 18 / .3)", hair: "rgb(14 15 18 / .14)", wash: "#e3fcf0" },
};

const CSS = `
@font-face { font-family: "Bricolage"; src: url(${FONTS}/bricolage-opsz.woff2) format("woff2"); font-weight: 200 800; }
@font-face { font-family: "Inter"; src: url(${FONTS}/inter-latin-400-normal.woff2) format("woff2"); font-weight: 400; }
@font-face { font-family: "Inter"; src: url(${FONTS}/inter-latin-500-normal.woff2) format("woff2"); font-weight: 500; }
@font-face { font-family: "Inter"; src: url(${FONTS}/inter-latin-600-normal.woff2) format("woff2"); font-weight: 600; }
*, *::before, *::after { box-sizing: border-box; margin: 0; }
body { width: fit-content; background: #888; }
.k { position: relative; overflow: hidden; background: var(--bg); color: var(--fg); font: 400 30px/1.35 Inter; -webkit-font-smoothing: antialiased; font-variant-numeric: tabular-nums; }
.k svg { display: block; }
.k .art { position: absolute; inset: 0; }
.k .art text { font: 500 24px Inter; fill: var(--fg); }
.k h1 { position: absolute; font: 600 124px/.94 Bricolage; letter-spacing: -.045em; text-wrap: balance; }
.k .top { position: absolute; left: 64px; right: 64px; display: flex; justify-content: space-between; align-items: center; }
.k .ad { display: grid; place-items: center; height: 60px; padding: 0 20px; border-radius: 12px; font: 600 38px/1 Inter; background: var(--fg); color: var(--bg); }
.k .logo { display: flex; align-items: center; gap: 13px; font: 600 46px/1 Bricolage; letter-spacing: -.04em; }
.k .logo svg { width: 50px; height: 50px; }
.k .foot { position: absolute; left: 64px; right: 64px; }
.k .end { font: 600 70px/1 Bricolage; letter-spacing: -.04em; }
.k .cost { font: 500 28px/1.3 Inter; color: var(--sub); }
.k .cost b { font-weight: 600; color: var(--fg); }
.k .bar { display: flex; align-items: center; gap: 20px; height: 92px; padding: 0 30px 0 21px; border-radius: 46px; background: #fff; color: #0e0f12; font: 600 42px/1 Inter; letter-spacing: -.02em; box-shadow: 0 0 0 1px rgb(14 15 18 / .1), 0 18px 40px -16px rgb(14 15 18 / .35); }
.k .bar svg { flex: none; width: 50px; height: 50px; }
/* A strip out of somebody's CV, a little larger than life. */
.cv { position: absolute; left: 0; right: 0; overflow: hidden; background: #fff; color: #34363b; font: 400 50px/1 "Liberation Serif", "Times New Roman", serif; box-shadow: 0 0 0 1px rgb(14 15 18 / .1), 0 22px 44px -22px rgb(14 15 18 / .5); }
.cv p { position: absolute; left: 330px; white-space: nowrap; }
.cv p::before { content: "•"; position: absolute; left: -42px; }
.cv b { font-weight: 400; background: #a9f5dc; box-shadow: 0 0 0 7px #a9f5dc; color: #0e0f12; }
.cv i { position: absolute; left: 64px; font: 600 41px/1.08 Inter; letter-spacing: -.02em; color: #0e0f12; }
/* On paper a soft shadow prints as a smudge, so the strip and the address have a line round them instead. */
.sheet .cv { box-shadow: none; }
.sheet .cv::after { content: ""; position: absolute; inset: 0; box-shadow: inset 0 3px 0 #0e0f12, inset 0 -3px 0 #0e0f12; }
.k.sheet .bar { box-shadow: 0 0 0 3px #0e0f12; }
`;

const vars = (t) => Object.entries(TONES[t]).map(([k, v]) => `--${k}:${v}`).join(";");
const fit = (text, room, most) => Math.min(most, Math.floor(room / (text.length * 0.535)));
const LINK = "exhbt.co.uk/with/maya";
/** What Exhbt does and what it costs, under every address. Two readers in two got the joke and still didn't know what was being sold; and a price that renews says so. */
const WHAT = "Turn coursework into a page for employers.", COST = `Free to build. Online it’s ${SAYS.premium}, until you cancel.`;
/** Under everything we made up. Big and dark enough to be read on a phone. */
const EG = "Made-up example";
/** The two lines under the address. A piece that is about something else than a page gives its own `what`; "" leaves it out. */
const says = (p, size = 28) => `<p class="cost" style="margin-top:17px;padding-left:4px;font-size:${size}px">${(p.what ?? WHAT) ? `<b>${p.what ?? WHAT}</b><br>` : ""}${p.cost ?? COST}</p>`;

const cv = (says, y, h, around = ["Team player", "Full clean driving licence"]) => `<div class="cv" style="top:${y}px;height:${h}px"><i style="top:${h / 2 - 45}px">Your CV<br>says</i><p style="top:${h / 2 - 101}px">${around[0]}</p><p style="top:${h / 2 - 26}px"><b>${says}</b></p><p style="top:${h / 2 + 50}px">${around[1]}</p></div>`;

/** The address, in a bar like the one a phone's browser has at its foot. Measured by shoot.cjs, because the site writes each affiliate's own address there. */
const bar = (link, room = 830) => `<div class="bar">${MARK()}<span data-slot="link" data-room="${room}" style="font-size:${fit(link, room, 42)}px">${link}</span></div>`;
/** Their QR code, `size` px square on white, ink on it. For print and slides only: nobody can scan the phone they are holding. */
const qr = (size, style = "") => `<div data-slot="qr" style="width:${size}px;height:${size}px;background:#fff;border-radius:${Math.round(size * 0.06)}px;${style}"><svg viewBox="0 0 ${QR.box} ${QR.box}" width="${size}" height="${size}"><path d="${QR.path}" fill="#0e0f12"/></svg></div>`;

/**
 * A picture of the kit. With `cv` it is one about a course: what you did, drawn; what your CV says; what to show them. Without it the drawing runs down to the closing line.
 * `cost` replaces what it costs where a piece is about something else than putting a page online.
 */
function course(p, shape, link = LINK, lines = 2) {
  const { w, h } = SHAPES[shape], story = shape === "story", sheet = shape === "a4", tone = sheet ? "paper" : p.tone, t = TONES[tone], head = p.size?.[shape] ?? p.size?.post ?? 124;
  // A story's last 340 px lie under the box people answer in, so everything that must be read ends above 1580.
  const at = story ? { top: 262, h1: 372, cv: 1118, cvh: 150, end: 1302 } : sheet ? { top: 60, h1: 164, cv: 1006, cvh: 150, end: 1190 } : { top: 52, h1: 146, cv: 866, cvh: 146, end: 1044 };
  return `<div class="k${sheet ? " sheet" : ""}" id="k" style="width:${w}px;height:${h}px;${vars(tone)}">
<svg class="art" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${p.draw({ w, h, t, shape, story, from: at.h1 + lines * head * 0.94 + 12, to: p.cv ? at.cv : at.end - 34 })}</svg>
<div class="top" style="top:${at.top}px"><span class="ad">Ad</span><span class="logo">${MARK(tone === "mint" ? "#0e0f12" : "#4fe9b4", tone === "mint" ? "#4fe9b4" : "#0e0f12")}exhbt</span></div>
<h1 style="left:62px;top:${at.h1}px;width:${p.wide ?? 960}px;font-size:${head}px">${p.did}</h1>
${p.cv ? cv(p.cv, at.cv, at.cvh, p.around) : ""}
${sheet ? `<div class="foot" style="top:${at.end}px;display:flex;justify-content:space-between;align-items:flex-start"><div style="width:672px"><p class="end" style="font-size:66px;text-wrap:balance">${p.end}</p><div style="height:24px"></div>${bar(link, 550)}${says(p, 26)}</div>${qr(262, "border-radius:0")}</div>` : `<div class="foot" style="top:${at.end}px"><p class="end">${p.end}</p><div style="height:24px"></div>${bar(link)}${says(p)}</div>`}
</div>`;
}
const page = (inner, more = "") => `<!doctype html><meta charset="utf-8"><style>${CSS}${more}</style>${inner}`;

/** The same made-up numbers every time. */
function dice(seed) {
  let a = seed >>> 0;
  const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.n = (m = 0, s = 1) => m + s * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  r.of = (lo, hi) => lo + (hi - lo) * r();
  return r;
}
const f1 = (v) => (Math.round(v * 10) / 10).toString();
/** A smooth line through points. */
const curve = (pts, k = 0.5) => { let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2; d += `C${f1(p1[0] + ((p2[0] - p0[0]) * k) / 3)} ${f1(p1[1] + ((p2[1] - p0[1]) * k) / 3)} ${f1(p2[0] - ((p3[0] - p1[0]) * k) / 3)} ${f1(p2[1] - ((p3[1] - p1[1]) * k) / 3)} ${f1(p2[0])} ${f1(p2[1])}`; } return d; };
const poly = (pts) => "M" + pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join("L");

module.exports = { SAYS, tied, SHAPES, TONES, CSS, FONTS, MARK, course, page, dice, curve, poly, f1, cv, bar, qr, vars, fit, LINK, WHAT, COST, EG };
