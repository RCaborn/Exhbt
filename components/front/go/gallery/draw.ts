import { acrossOf, nameLines, OWN, sideOf, VISITORS, wallAt, type Plan } from "@/lib/front/go-gallery";

/** The building's inks, read from the stylesheet (gallery.css), so that no colour is named here. */
export type Inks = Record<"wall" | "lit" | "side" | "ceiling" | "floor" | "edge" | "trim" | "figure" | "bench" | "ink" | "ghost", string>;

/** A rectangle: on a wall it is measured from the wall's middle at the height of the eye, on the screen from the point the eye looks at. */
export type Box = { l: number; t: number; r: number; b: number };

/**
 * What the page says about itself, which the drawing goes by: the visitor's name for over the way in, the face it is set
 * in, how wide the window is, and where each room's piece and its label hang on their wall.
 */
export type Look = { name: string; face: string; wide: number; hangs: readonly Box[] };

/** Nothing nearer the eye than this is drawn: a sheet that passes through the eye has no place on a screen. */
const NEAR = 6;
/** How tall the skirting is, and how long one slab of the floor. */
const SKIRT = 13;
const SLAB = 300;

/** The middle of the door in wall `i`, which is the middle of the room behind it. The last wall has none. */
const doorIn = (i: number, plan: Plan): number | null => (i >= plan.rooms - 1 ? null : acrossOf(i + 1) * plan.door);
/** The way in is a lower door than the rest, so there is wall over it for a name. */
const doorTall = (i: number, plan: Plan): number => (i < 0 ? plan.doorH * 0.8 : plan.doorH);

/**
 * What can be seen through the doorway of wall `i` from `eye`: the opening in the wall's face, less what its depth hides.
 * Null for a wall with no door, or one the eye has reached.
 */
export function throughDoor(i: number, eye: { x: number; z: number }, plan: Plan): Box | null {
  const mid = doorIn(i, plan);
  const d = eye.z - wallAt(i, plan.deep);
  if (mid === null || d <= NEAR) return null;
  const box: Box = { l: -Infinity, t: -Infinity, r: Infinity, b: Infinity };
  for (const far of [d, d + plan.thick]) {
    const s = plan.p / far;
    box.l = Math.max(box.l, (mid - plan.doorW / 2 - eye.x) * s);
    box.r = Math.min(box.r, (mid + plan.doorW / 2 - eye.x) * s);
    box.t = Math.max(box.t, (plan.floor - doorTall(i, plan)) * s);
    box.b = Math.min(box.b, plan.floor * s);
  }
  return box;
}

/**
 * THE LIGHT ON A WALL, drawn once and kept: the wall's own shade, a lamp's pool from above and the dimmer corners. It is
 * soft all over, so a small picture of it stretched over the wall is enough. `kind`: a wall with a piece ("lamp"), the
 * last wall, whose lamp is tighter and brighter ("spot"), and the two lit from the whole ceiling ("wash").
 */
type Light = "lamp" | "spot" | "wash";
const lights = new Map<string, { wall: HTMLCanvasElement; mirror: HTMLCanvasElement }>();
function lightOf(kind: Light, inks: Inks) {
  const key = kind + inks.wall + inks.lit;
  const had = lights.get(key);
  if (had) return had;
  const [w, h] = [320, 144];
  const wall = document.createElement("canvas");
  wall.width = w;
  wall.height = h;
  const c = wall.getContext("2d")!;
  c.fillStyle = inks.wall;
  c.fillRect(0, 0, w, h);
  /** A soft oval of light: its middle, its two radii and how strong, all as shares of the wall. */
  const oval = (x: number, y: number, rx: number, ry: number, strong: number, core = 0.25) => {
    c.save();
    c.translate(x * w, y * h);
    c.scale(rx * w, ry * h);
    const g = c.createRadialGradient(0, 0, core, 0, 0, 1);
    g.addColorStop(0, inks.lit);
    g.addColorStop(1, "rgb(255 255 255 / 0)");
    c.globalAlpha = strong;
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  };
  if (kind === "wash") oval(0.5, 0.3, 0.46, 0.8, 0.9, 0.1);
  else {
    // The lamp is in the ceiling in front of the wall: a narrow beam down to the piece, then its pool.
    oval(0.5, 0.0, kind === "spot" ? 0.1 : 0.12, 0.62, 0.75, 0.05);
    oval(0.5, 0.5, kind === "spot" ? 0.23 : 0.27, kind === "spot" ? 0.5 : 0.56, 1, kind === "spot" ? 0.45 : 0.35);
  }
  // The corners and the top fall away a little, as they do in a room lit from its middle.
  const dim = c.createLinearGradient(0, 0, 0, h);
  dim.addColorStop(0, "rgb(14 15 18 / 0.07)");
  dim.addColorStop(0.35, "rgb(14 15 18 / 0)");
  c.fillStyle = dim;
  c.fillRect(0, 0, w, h);
  for (const x of [0, w]) {
    const edge = c.createLinearGradient(x, 0, x ? w * 0.82 : w * 0.18, 0);
    edge.addColorStop(0, `rgb(14 15 18 / ${kind === "spot" ? 0.09 : 0.05})`);
    edge.addColorStop(1, "rgb(14 15 18 / 0)");
    c.fillStyle = edge;
    c.fillRect(0, 0, w, h);
  }
  // The same wall as the floor gives it back: strongest at the wall's foot, gone a little way out.
  const mirror = document.createElement("canvas");
  mirror.width = w;
  mirror.height = h;
  const m = mirror.getContext("2d")!;
  m.drawImage(wall, 0, 0);
  m.globalCompositeOperation = "destination-in";
  const fade = m.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0.1, "rgb(0 0 0 / 0)");
  fade.addColorStop(1, "rgb(0 0 0 / 0.62)");
  m.fillStyle = fade;
  m.fillRect(0, 0, w, h);
  const now = { wall, mirror };
  lights.set(key, now);
  return now;
}

let figure: Path2D | null = null;
/** How wide a name's lines are at 100px, kept: it is asked for every frame the way in is in sight. */
let lettered: { key: string; lines: string[]; wide: number } | null = null;

/**
 * The rooms as the eye sees them, drawn from the furthest to the nearest so that each wall covers what is behind it and
 * leaves its doorway open. `cx` and `cy` are where the eye looks on the canvas, in its own pixels, and `k` how many of
 * those a CSS pixel is.
 *
 * The pieces and their labels aren't drawn here: they are the page's own words, moved by Walk.tsx to where this puts their wall.
 */
export function drawRooms(ctx: CanvasRenderingContext2D, w: number, h: number, cx: number, cy: number, k: number, eye: { x: number; z: number }, plan: Plan, inks: Inks, look: Look) {
  const { p, deep, doorW, half, floor, ceil, thick, rooms } = plan;
  figure ??= new Path2D(VISITORS.stands);
  const X = (x: number, d: number) => cx + ((x - eye.x) * p * k) / d;
  const Y = (y: number, d: number) => cy + (y * p * k) / d;
  type Corner = readonly [across: number, down: number, far: number];
  const trace = (corners: readonly Corner[]) => {
    ctx.beginPath();
    corners.forEach(([x, y, d], i) => (i ? ctx.lineTo(X(x, d), Y(y, d)) : ctx.moveTo(X(x, d), Y(y, d))));
    ctx.closePath();
  };
  /** A flat sheet: filled, and with a hairline round it unless `bare`. */
  const sheet = (ink: string | CanvasGradient, corners: readonly Corner[], bare = false) => {
    trace(corners);
    ctx.fillStyle = ink;
    ctx.fill();
    if (!bare) ctx.stroke();
  };
  /** Light lying on something: white, at a share of its strength. */
  const lightOn = (corners: readonly Corner[], strong: number) => {
    ctx.globalAlpha = strong;
    sheet(inks.lit, corners, true);
    ctx.globalAlpha = 1;
  };
  const hair = () => {
    ctx.lineWidth = k;
    ctx.strokeStyle = inks.edge;
  };
  ctx.lineJoin = "round";
  hair();
  // Outside the way in, over its wall.
  ctx.fillStyle = inks.lit;
  ctx.fillRect(0, 0, w, h);

  // The nearest wall still ahead, and three rooms past it: more can't be seen through the doors.
  const nearest = Math.max(-1, Math.ceil((NEAR - eye.z) / deep - 1 - 1e-9));
  for (let i = Math.min(rooms - 1, nearest + 3); i >= -1; i--) {
    const d = eye.z - wallAt(i, deep);
    if (d + thick <= NEAR) break;
    const mid = acrossOf(i) * plan.door;
    const door = doorIn(i, plan);
    const top = floor - doorTall(i, plan);
    // The side of the room away from its door, where its own thing stands.
    const away = i < 0 ? -1 : -sideOf(i);
    const light = lightOf(i < 0 || i === 0 ? "wash" : i === rooms - 1 ? "spot" : "lamp", inks);

    // The wall's own depth, seen in its doorway: the strip of floor, the underside of its top and its two sides.
    if (door !== null) {
      const back = d + thick;
      const front = Math.max(d, NEAR);
      const [a, b] = [door - doorW / 2, door + doorW / 2];
      sheet(inks.edge, [[a, floor, back], [b, floor, back], [b, floor, front], [a, floor, front]]);
      sheet(inks.side, [[a, top, back], [b, top, back], [b, top, front], [a, top, front]]);
      for (const x of [a, b]) sheet(inks.side, [[x, top, back], [x, floor, back], [x, floor, front], [x, top, front]]);
    }

    if (d > NEAR) {
      // The wall that faces you, with its doorway left open, and the light on it.
      const s = (p * k) / d;
      const [l, r, t, b] = [X(mid - half, d), X(mid + half, d), Y(-ceil, d), Y(floor, d)];
      const face = new Path2D();
      face.rect(l, t, r - l, b - t);
      if (door !== null) face.rect(X(door - doorW / 2, d), Y(top, d), doorW * s, b - Y(top, d));
      ctx.save();
      ctx.clip(face, "evenodd");
      ctx.drawImage(light.wall, l, t, r - l, b - t);
      // The skirting, which a white wall stands on.
      ctx.fillStyle = inks.lit;
      ctx.fillRect(l, b - SKIRT * s, r - l, SKIRT * s);
      ctx.fillStyle = inks.edge;
      ctx.fillRect(l, b - SKIRT * s - k, r - l, k);
      if (i < 0) letter(s, X(0, d), Y(top, d));
      ctx.restore();
      ctx.stroke(face);
      if (door !== null) {
        // A doorway is drawn round, as on a plan.
        ctx.lineWidth = Math.max(k, 4 * s);
        ctx.strokeStyle = inks.trim;
        ctx.beginPath();
        ctx.moveTo(X(door - doorW / 2, d), b);
        ctx.lineTo(X(door - doorW / 2, d), Y(top, d));
        ctx.lineTo(X(door + doorW / 2, d), Y(top, d));
        ctx.lineTo(X(door + doorW / 2, d), b);
        ctx.stroke();
        hair();
      }
    }

    // The room in front of that wall, as far towards the eye as it goes.
    const from = Math.max(d, NEAR);
    const to = Math.max(NEAR, d - deep + thick);
    if (from <= to) continue;
    /** A distance out from the wall, kept inside what is drawn. Null when the eye has passed it. */
    const out = (share: number) => (d - share * deep > NEAR ? d - share * deep : null);
    // Outside the way in there is only the ground, and it is wide.
    const wide = i < 0 ? half * 5 : half;
    const ground: Corner[] = [[mid - wide, floor, from], [mid + wide, floor, from], [mid + wide, floor, to], [mid - wide, floor, to]];
    sheet(inks.floor, ground);
    ctx.save();
    trace(ground);
    ctx.clip();
    if (d > NEAR) {
      // A polished floor gives the lit wall back.
      const [l, r, t, b] = [X(mid - half, d), X(mid + half, d), Y(-ceil, d), Y(floor, d)];
      ctx.drawImage(light.mirror, l, b + (b - t), r - l, t - b);
    }
    // Its slabs: the joints that run away from you, and the ones that cross.
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    for (let x = mid - wide; x <= mid + wide; x += SLAB) {
      ctx.moveTo(X(x, from), Y(floor, from));
      ctx.lineTo(X(x, to), Y(floor, to));
    }
    for (let far = d - SLAB; far > to; far -= SLAB) {
      ctx.moveTo(X(mid - wide, far), Y(floor, far));
      ctx.lineTo(X(mid + wide, far), Y(floor, far));
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
    if (i < 0) continue;

    const own = OWN[i];
    sheet(inks.ceiling, [[mid - half, -ceil, from], [mid + half, -ceil, from], [mid + half, -ceil, to], [mid - half, -ceil, to]]);
    // A skylight, and the daylight it drops on the floor.
    const [skyFar, skyNear] = [out(0.16), out(0.44)];
    if (own === "skylight" && skyFar) {
      const near = skyNear ?? NEAR;
      const reach = half * 0.42;
      sheet(inks.lit, [[mid - reach, -ceil, skyFar], [mid + reach, -ceil, skyFar], [mid + reach, -ceil, near], [mid - reach, -ceil, near]]);
      for (const x of [mid - reach / 3, mid + reach / 3]) sheet(inks.edge, [[x, -ceil, skyFar], [x, -ceil, near]]);
      lightOn([[mid - reach, floor, skyFar], [mid + reach, floor, skyFar], [mid + reach, floor, near], [mid - reach, floor, near]], 0.34);
    }
    for (const x of [mid - half, mid + half]) {
      // A wall beside you is lit where it meets the wall with the lamp on it, and dimmer towards you.
      const shade = ctx.createLinearGradient(X(x, from), 0, X(x, to), 0);
      shade.addColorStop(0, inks.wall);
      shade.addColorStop(0.5, inks.side);
      sheet(Math.abs(X(x, from) - X(x, to)) < 1 ? inks.side : shade, [[x, -ceil, from], [x, floor, from], [x, floor, to], [x, -ceil, to]]);
      sheet(inks.lit, [[x, floor - SKIRT, from], [x, floor, from], [x, floor, to], [x, floor - SKIRT, to]]);
    }
    const wallX = mid + away * half;
    // A tall window in the wall beside you, and its light across the floor.
    const [winFar, winNear] = [out(0.2), out(0.42)];
    if (own === "window" && winFar) {
      const near = winNear ?? NEAR;
      const [high, low] = [-ceil * 0.62, floor * 0.5];
      sheet(inks.lit, [[wallX, high, winFar], [wallX, low, winFar], [wallX, low, near], [wallX, high, near]]);
      ctx.strokeStyle = inks.trim;
      trace([[wallX, high, winFar], [wallX, low, winFar], [wallX, low, near], [wallX, high, near]]);
      ctx.stroke();
      const between = (winFar + near) / 2;
      sheet(inks.trim, [[wallX, high, between], [wallX, low, between]]);
      hair();
      const reach = -away * half * 1.15;
      const slant = deep * 0.12;
      lightOn([[wallX, floor, winFar], [wallX + reach, floor, Math.max(NEAR, winFar - slant)], [wallX + reach, floor, Math.max(NEAR, near - slant)], [wallX, floor, near]], 0.42);
    }
    // What stands beside the piece is clear of it and of its label.
    const hang = look.hangs[i];
    const beside = mid + away * ((hang ? (away < 0 ? -hang.l : hang.r) : 0) + half * 0.16);
    // A bench to one side of the piece, end on: a dark seat on two legs, and its shadow.
    const [benchFar, benchNear] = [out(0.2), out(0.2 + 460 / deep)];
    if (own === "bench" && benchFar) {
      const near = benchNear ?? NEAR;
      const [a, b] = [beside + away * 120, beside];
      const [seat, under] = [floor - 100, floor - 72];
      ctx.globalAlpha = 0.14;
      sheet(inks.ink, [[a, floor, benchFar], [b - away * 40, floor, benchFar], [b - away * 40, floor, near], [a, floor, near]], true);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = inks.ink;
      for (const leg of [benchFar - 50, near + 80]) if (leg > near && leg - 30 > NEAR) sheet(inks.ink, [[b, under, leg], [b, floor, leg], [b, floor, leg - 30], [b, under, leg - 30]]);
      sheet(inks.bench, [[a, seat, benchFar], [b, seat, benchFar], [b, seat, near], [a, seat, near]]);
      sheet(inks.ink, [[b, seat, benchFar], [b, under, benchFar], [b, under, near], [b, seat, near]]);
      if (benchNear) sheet(inks.ink, [[a, seat, near], [b, seat, near], [b, under, near], [a, under, near]]);
      hair();
    }
    // Somebody looking, beside the piece and a little out from the wall, with their shadow at their feet.
    const stands = d - p * 0.8;
    if (own === "visitor" && stands > p * 0.12) {
      const s = ((floor * 1.07) / 420) * ((p * k) / stands);
      const [fx, fy] = [X(beside, stands), Y(floor, stands)];
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = inks.ink;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 62 * s, 9 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(fx - 60 * s, fy - 418 * s);
      ctx.scale(s, s);
      ctx.fillStyle = inks.figure;
      ctx.fill(figure);
      ctx.restore();
    }
  }

  /** The visitor's name, lettered on the wall over the way in: `s` is the wall's size on the canvas, and `(x, y)` the middle of the door's top. */
  function letter(s: number, x: number, y: number) {
    // Measured again once the face itself has come.
    const key = look.name + look.face + document.fonts.status;
    if (lettered?.key !== key) {
      const lines = look.name ? nameLines(look.name) : ["Your name"];
      ctx.font = `600 100px ${look.face}`;
      lettered = { key, lines, wide: Math.max(...lines.map((line) => ctx.measureText(line).width)) };
    }
    const { lines, wide } = lettered;
    // As large as the wall over the door and the window's width have room for.
    const size = Math.min((floor * 0.21) / (lines.length > 1 ? 1.75 : 1), (Math.min(look.wide * 0.8, half * 1.5) * 100) / wide) * s;
    ctx.font = `600 ${size}px ${look.face}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = look.name ? inks.ink : inks.ghost;
    lines.forEach((line, n) => ctx.fillText(line, x, y - floor * 0.12 * s - (lines.length - 1 - n) * size * 0.98));
  }
}
