import { squash } from "./kit";
import type { Said } from "./links-read";

/**
 * Arrows out of a statistics program's own printing, pasted into the write-up or left beside it as text: lavaan's summary, PROCESS for SPSS, SAS and R, and
 * the summary of R's mediation package. Each is known by its headings, and a line that isn't one of its rows is left alone.
 */
const N = /-?(?:\d+\.\d+|\.\d+|\d+(?:\.\d+)?(?:e-?\d+)?)/g,
  dp = (s: string): number => /\.(\d+)/.exec(s)?.[1]?.length ?? 0;
const near = (list: readonly number[], v: number): boolean => list.some((x) => Math.abs(Math.abs(x) - Math.abs(v)) <= 0.0051);

export function outputs(text: string, told: readonly number[]): Said[] {
  const L = text.split(/\r?\n/);
  return [...lavaan(L, told), ...process(L, told), ...mediate(L)];
}

/** "Regressions:" with "sleep ~" over its rows, and "Defined Parameters:" for what was multiplied. */
function lavaan(L: string[], told: readonly number[]): Said[] {
  let part = "",
    heads: string[] = [],
    to = "";
  const got: { role: Said["role"]; from: string; to: string; n: string[]; heads: string[] }[] = [];
  for (const l of L) {
    const h = /^\s*(Regressions|Defined Parameters|Latent Variables|Covariances|Variances|Intercepts|Thresholds|R-Square)\s*:/.exec(l)?.[1];
    if (h) {
      part = h;
      to = "";
      continue;
    }
    if (!part) continue;
    if (/\bEstimate\b/.test(l) && /Std\.Err/.test(l)) {
      heads = squash(l).split(" ");
      continue;
    }
    const y = /^\s*([\w.]+)\s*~\s*$/.exec(l);
    if (y) {
      to = y[1]!;
      continue;
    }
    const r = /^\s*([A-Za-z][\w.]*)\s+(?:\(\S+\)\s+)?(-?\d.*)$/.exec(l);
    if (!r || !heads.length) {
      if (/^\S/.test(l) && !/^```/.test(l)) part = "";
      continue;
    }
    const n = r[2]!.match(N) ?? [];
    if (part === "Regressions" && to) got.push({ role: "link", from: r[1]!, to, n, heads });
    else if (part === "Defined Parameters") {
      const k = r[1]!.toLowerCase();
      if (/ind|^ab$|med/.test(k)) got.push({ role: "through", from: "", to: "", n, heads });
      else if (/tot|^c$/.test(k)) got.push({ role: "total", from: "", to: "", n, heads });
    }
  }
  if (!got.length) return [];
  const H = got[0]!.heads,
    std = H.findIndex((h) => /std\.all/i.test(h)),
    hits = (c: number) => got.filter((g) => g.n[c] !== undefined && near(told, Number(g.n[c]))).length,
    use = std >= 0 && hits(std) >= hits(0) ? std : 0,
    p = H.findIndex((h) => /^P\(/.test(h)),
    lo = H.findIndex((h) => /ci\.lower/i.test(h)),
    hi = H.findIndex((h) => /ci\.upper/i.test(h));
  return got.flatMap((g): Said[] => {
    const v = g.n[use];
    return v === undefined
      ? []
      : [
          {
            role: g.role,
            from: g.from,
            to: g.to,
            v: Number(v),
            dp: dp(v),
            ...(use === 0 && lo > 0 && g.n[lo] !== undefined && g.n[hi] !== undefined ? { lo: Number(g.n[lo]), hi: Number(g.n[hi]) } : {}),
            ...(p > 0 && g.n[p] !== undefined ? { p: Number(g.n[p]) } : {}),
            rank: 1,
            own: use === 0,
          },
        ];
  });
}

/** One block for each outcome, then the direct and the indirect effects with their bootstrap limits. */
function process(L: string[], told: readonly number[]): Said[] {
  const out: Said[] = [],
    row = (l: string): { name: string; n: string[] } | null => {
      const q = /^\s*([A-Za-z][\w.]*(?: [A-Za-z][\w.]*)?)?\s*((?:-?\d*\.\d+\s*){3,})$/.exec(l);
      return q ? { name: q[1] ?? "", n: q[2]!.match(N) ?? [] } : null;
    },
    starts = L.flatMap((l, i) => (/^\s*OUTCOME VARIABLE\s*:?/i.test(l) ? [i] : []));
  if (!starts.length) return out;
  let X = "",
    Y = "";
  for (const l of L) {
    const x = /^\s*X\s*[:=]\s*(\w+)/.exec(l),
      y = /^\s*Y\s*[:=]\s*(\w+)/.exec(l);
    if (x) X = x[1]!;
    if (y) Y = y[1]!;
  }
  for (const i of starts) {
    const to = squash(/:\s*(\S.*)$/.exec(L[i]!)?.[1] ?? L.slice(i + 1).find((l) => l.trim()) ?? ""),
      all = L.slice(Math.max(0, i - 6), i).some((l) => /TOTAL EFFECT MODEL/i.test(l));
    let k = L.findIndex((l, j) => j > i && /^\s*Model\s*$/.test(l) && /coeff/i.test(L[j + 1] ?? ""));
    if (k < 0 || starts.some((s) => s > i && s < k)) continue;
    for (k += 2; k < L.length; k++) {
      const r = row(L[k]!);
      if (!r) break;
      if (/^constant$/i.test(r.name) || !r.name) continue;
      out.push({
        role: all ? "total" : "link",
        from: r.name,
        to,
        v: Number(r.n[0]),
        dp: dp(r.n[0]!),
        ...(r.n.length >= 6 ? { lo: Number(r.n[4]), hi: Number(r.n[5]) } : {}),
        ...(r.n.length >= 4 ? { p: Number(r.n[3]) } : {}),
        rank: 1,
        own: true,
      });
    }
    if (!Y) Y = to;
  }
  const block = (re: RegExp): { name: string; n: string[] }[] => {
    const i = L.findIndex((l) => re.test(l));
    if (i < 0) return [];
    const got = [];
    for (let k = i + 1; k < Math.min(L.length, i + 14); k++) {
      if (/^\s*\S.*:\s*$/.test(L[k]!) || /effect of X on Y/i.test(L[k]!)) break;
      const r = row(L[k]!);
      if (r) got.push(r);
    }
    return got;
  };
  const std = block(/^\s*Completely standardized indirect effect/i),
    raw = block(/^\s*Indirect effect\(s\) of X on Y/i),
    use = std.length && std.some((r) => near(told, Number(r.n[0]))) && !raw.some((r) => near(told, Number(r.n[0]))) ? std : raw;
  for (const r of use)
    if (!/^TOTAL$/i.test(r.name) && r.name)
      out.push({
        role: "through",
        from: X,
        to: Y,
        via: [r.name],
        v: Number(r.n[0]),
        dp: dp(r.n[0]!),
        ...(r.n.length >= 4 ? { lo: Number(r.n[2]), hi: Number(r.n[3]) } : {}),
        rank: 1,
        own: use !== std,
      });
  return out;
}

/** ACME is what goes through, ADE what is left, and the arrows themselves have to come from somewhere else. */
function mediate(L: string[]): Said[] {
  return L.flatMap((l): Said[] => {
    const q = /^\s*(ACME|ADE|Total Effect)(?: \((?:average|control)\))?\s+(-?\d.*)$/.exec(l),
      n = q?.[2]!.match(N);
    return q && n && n.length >= 3
      ? [
          {
            role: q[1] === "ACME" ? "through" : q[1] === "ADE" ? "link" : "total",
            from: "",
            to: "",
            v: Number(n[0]),
            dp: dp(n[0]!),
            lo: Number(n[1]),
            hi: Number(n[2]),
            rank: 1,
          },
        ]
      : [];
  });
}
