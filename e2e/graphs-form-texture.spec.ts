import { test } from "@playwright/test";
import { TEXTURES, classOf, namedIn, systemIn, textureIn, toBorder, type System } from "../lib/graphs/forms/texture";
import { is } from "./graphs";

/** The texture classes of two systems: the written limits and the drawn borders say the same, inside every class and on its corners. */
test("the texture form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const inPoly = (c: number, s: number, at: readonly (readonly [number, number])[]) => {
    let q = false;
    for (let i = 0, j = at.length - 1; i < at.length; j = i++) {
      const [yi, xi] = at[i]!,
        [yj, xj] = at[j]!;
      if (yi > c !== yj > c && s < ((xj - xi) * (c - yi)) / (yj - yi) + xi) q = !q;
    }
    return q;
  };
  const area = (at: readonly (readonly [number, number])[]) =>
    Math.abs(
      at.reduce((n, [c, s], k) => {
        const [d, t] = at[(k + 1) % at.length]!;
        return n + c * t - d * s;
      }, 0),
    ) / 2;
  for (const sys of ["ew", "usda"] as System[]) {
    is(
      `${sys}: the classes fill the triangle`,
      Math.abs(TEXTURES[sys].reduce((n, t) => n + area(t.at), 0) - 5000) < 1e-6,
      String(TEXTURES[sys].reduce((n, t) => n + area(t.at), 0)),
    );
    let off = 0,
      n = 0;
    const seen = new Map<string, number>();
    for (let c = 0.37; c < 100; c += 0.71)
      for (let s = 0.29; s + c < 100; s += 0.73) {
        const z = 100 - c - s,
          name = classOf(sys, s, z, c),
          t = TEXTURES[sys].filter((q) => inPoly(c, s, q.at));
        n++;
        seen.set(name, (seen.get(name) ?? 0) + 1);
        if ((t.length !== 1 || t[0]!.name !== name) && toBorder(sys, s, z, c) > 0.02) {
          off++;
        }
      }
    is(`${sys}: limits and borders agree at ${n} points`, off === 0, String(off));
    is(`${sys}: every class has points inside it`, TEXTURES[sys].every((t) => (seen.get(t.name) ?? 0) > 20) && seen.size === TEXTURES[sys].length);
    for (const t of TEXTURES[sys])
      for (const [c, s] of t.at) {
        const name = classOf(sys, s, 100 - c - s, c),
          here = TEXTURES[sys]
            .filter((q) =>
              q.at.some(([a, b], k) => {
                const [d, e] = q.at[(k + 1) % q.at.length]!,
                  x = (c - a) * (e - b) - (s - b) * (d - a);
                return Math.abs(x) < 1e-9 && c >= Math.min(a, d) && c <= Math.max(a, d) && s >= Math.min(b, e) && s <= Math.max(b, e);
              }),
            )
            .map((q) => q.name);
        if (!here.includes(name)) is(`${sys}: corner ${c} clay ${s} sand belongs to a class that meets there`, false, `${name} not of ${here}`);
      }
  }
  /* on a border, by each system's rules */
  const E = (sand: number, silt: number, clay: number) => classOf("ew", sand, silt, clay),
    U = (sand: number, silt: number, clay: number) => classOf("usda", sand, silt, clay);
  for (const [got, want, what] of [
    [E(36, 29, 35), "clay", "35% clay"],
    [E(36, 30, 34), "clay loam", "34% clay"],
    [E(45, 37, 18), "clay loam", "18% clay"],
    [E(45, 38, 17), "sandy silt loam", "17% clay"],
    [E(50, 40, 10), "sandy loam", "half sand"],
    [E(49, 41, 10), "sandy silt loam", "49% sand"],
    [E(20, 70, 10), "sandy silt loam", "20% sand"],
    [E(19, 71, 10), "silt loam", "19% sand"],
    [E(70, 30, 0), "sandy loam", "silt and twice the clay at 30"],
    [E(71, 29, 0), "loamy sand", "just under"],
    [E(85, 15, 0), "loamy sand", "15 of silt"],
    [E(86, 14, 0), "sand", "14 of silt"],
    [E(45, 20, 35), "sandy clay", "45% sand and 35% clay"],
    [E(10, 50, 40), "silty clay", "half silt"],
    [E(55, 20, 25), "sandy clay loam", "sandy and a quarter clay"],
    [E(10, 65, 25), "silty clay loam", "silty and a quarter clay"],
    [U(40, 40, 20), "loam", "the middle"],
    [U(36, 29, 35), "clay loam", "35% clay is no clay there"],
    [U(30, 30, 40), "clay", "40% clay"],
    [U(45, 28, 27), "clay loam", "27% clay"],
    [U(46, 28, 26), "loam", "26% clay"],
    [U(52, 40, 8), "loam", "52% sand"],
    [U(53, 39, 8), "sandy loam", "53% sand"],
    [U(10, 85, 5), "silt", "85% silt"],
    [U(30, 50, 20), "silt loam", "half silt"],
    [U(60, 13, 27), "sandy clay loam", "27% clay and little silt"],
    [U(50, 14, 36), "sandy clay", "sandy and 36% clay"],
    [U(20, 45, 35), "silty clay loam", "20% sand"],
    [U(5, 50, 45), "silty clay", "half silt"],
    [U(92, 5, 3), "sand", "sand"],
    [U(82, 13, 5), "loamy sand", "loamy sand"],
  ] as const)
    is(`${what}: ${want}`, got === want, got);
  is("99 from rounding is put right", E(63, 24, 12) === "sandy loam");
  /* which system */
  is(
    "a system is taken only when it is named",
    systemIn("the texture triangle for England and Wales") === "ew" &&
      systemIn("classed with the USDA triangle") === "usda" &&
      systemIn("the UK soil texture triangle") === "ew" &&
      systemIn("the texture triangle") === null &&
      systemIn("a farm in England; the triangle") === null &&
      systemIn("the USDA triangle and the England and Wales one") === null &&
      systemIn("Department for the UK. We used soil") === null,
  );
  is(
    "classes as they are typed",
    textureIn("ew", "Sandy-Loam") === "sandy loam" &&
      textureIn("ew", "SZL") === "sandy silt loam" &&
      textureIn("ew", "loam") === "" &&
      textureIn("usda", "Silty loam") === "silt loam",
  );
  is(
    "the longest name wins",
    namedIn("ew", "12 were silty clay loam, one clay loam and one clay")
      .map((q) => q.name)
      .join() === "silty clay loam,clay loam,clay",
  );
});
