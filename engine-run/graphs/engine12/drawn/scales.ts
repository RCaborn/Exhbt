/**
 * From places on the page to values: the scale that fits an axis's labels, and the reader it gives.
 */
import type { Fit, Reader, Tick } from "./types";
import { parseDate, parseNumber } from "./labels";
import { sig, uniq } from "./small";

/** Straight-line fit of value on position by least squares; resid is the worst miss, in points. */
function line(pos: number[], val: number[]) {
  const n = pos.length,
    mx = pos.reduce((a, b) => a + b, 0) / n,
    my = val.reduce((a, b) => a + b, 0) / n;
  let sxy = 0,
    sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (pos[i] - mx) * (val[i] - my);
    sxx += (pos[i] - mx) ** 2;
  }
  if (!sxx || !sxy) return null;
  const k = sxy / sxx,
    c = my - k * mx;
  return { k, c, resid: Math.max(...pos.map((p, i) => Math.abs((val[i] - c) / k - p))) };
}
/** Tries number (linear, log) and date scales. Returns the one that fits, or null. */
export function fitScale(ticks: Tick[], tol: number): Fit | null {
  const pos = ticks.map((t) => t.pos),
    tries: Fit[] = [];
  const nums = ticks.flatMap((t) => parseNumber(t.str) ?? []);
  if (nums.length === ticks.length) {
    const units = uniq(nums.map((n) => n.unit).filter(Boolean)),
      v = nums.map((n) => n.v);
    if (units.length <= 1) {
      const l = line(pos, v);
      if (l) tries.push({ scale: "linear", ...l, unit: units[0] ?? "", vals: v });
      if (v.every((x) => x > 0)) {
        const g = Math.max(...v) > 1.02 * Math.min(...v) && line(pos, v.map(Math.log10));
        if (g) tries.push({ scale: "log", ...g, unit: units[0] ?? "", vals: v });
      }
    }
  }
  const ds = ticks.map((t) => parseDate(t.str)),
    keys = uniq(ds.flatMap((d) => Object.keys(d))).filter((k) => ds.every((d) => d[k]));
  for (const k of keys) {
    const a = line(
      pos,
      ds.map((d) => d[k].d),
    );
    if (a) tries.push({ scale: "date", by: "day", format: k, ...a, coarse: !ds[0][k].day });
    if (!ds[0][k].day) {
      const b = line(
        pos,
        ds.map((d) => d[k].mo),
      );
      if (b) tries.push({ scale: "date", by: "month", format: k, ...b, coarse: true });
    }
  }
  // whole years stand 365 or 366 days apart on an axis of dates, and evenly on an axis of numbers
  if (nums.length === ticks.length && nums.length > 3 && nums.every((n) => !n.unit && n.v % 1 === 0 && n.v >= 1500 && n.v <= 2100)) {
    const days = line(
      pos,
      nums.map((n) => Date.UTC(n.v, 0, 1) / 864e5),
    );
    if (days && tries[0]?.resid > 0.025 && days.resid < 0.3 * tries[0].resid) return { scale: "date", by: "day", format: "y", ...days };
  }
  tries.sort((a, b) => a.resid - b.resid);
  const best = tries[0];
  if (!best || best.resid > tol) return null;
  // another reading only matters if it fits as well and would give different values
  const lo = Math.min(...pos),
    hi = Math.max(...pos),
    pad = (hi - lo) * 0.15,
    rb = reader(best),
    num = (v: number | string) => (typeof v === "string" ? Date.parse(v) : v),
    span = Math.abs(num(rb(hi)) - num(rb(lo)));
  for (const t of tries) {
    if (t === best || t.resid > tol || (t.scale === "date" && best.scale === "date" && t.format === best.format)) continue;
    if (t.scale !== "date" && best.scale !== "date" && t.resid > 6 * Math.max(best.resid, 0.02)) continue;
    const rt = reader(t),
      worst =
        (t.scale === "date") !== (best.scale === "date")
          ? 1
          : Math.max(...[lo - pad, lo, (3 * lo + hi) / 4, (lo + hi) / 2, hi, hi + pad].map((p) => Math.abs(num(rb(p)) - num(rt(p))) / span));
    if (worst > 0.004) best.ambiguous = `${t.scale}${t.format ? " " + t.format : ""}`;
  }
  return best;
}
export function reader(fit: Fit): Reader {
  // position -> value
  const f = (p: number) => fit.k * p + fit.c,
    add = fit.add ?? 0,
    mult = fit.mult ?? 1;
  if (fit.scale === "linear") return (p) => f(p) * mult + add;
  if (fit.scale === "log") return (p) => 10 ** f(p) * mult;
  return (p) => {
    if (fit.by === "day") return new Date(Math.round(f(p) * 1440) * 60000).toISOString().slice(0, 16).replace("T00:00", "");
    const m = Math.round(f(p));
    return new Date(Date.UTC(1970, m, 1)).toISOString().slice(0, 7);
  };
}

/** The same, rounded to a millionth of the axis (or six figures on a log axis), so that nought reads 0. */
export function tidy(fit: Fit, a: number, b: number): Reader {
  const r0 = reader(fit);
  if (fit.scale === "date") return r0;
  const r = (p: number) => r0(p) as number;
  if (fit.scale === "log") return (p) => sig(r(p), 6);
  const step = 10 ** (Math.floor(Math.log10(Math.abs(r(b) - r(a)))) - 5);
  return (p) => {
    const v = Math.round(r(p) / step) * step;
    return Number(v.toPrecision(12)) || 0;
  };
}
