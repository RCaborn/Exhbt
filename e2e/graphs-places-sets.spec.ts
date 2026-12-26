import { test } from "@playwright/test";
import { placeIn, placeSets, plainName } from "../lib/graphs/forms/maps";
import { is } from "./graphs";

test("every map's places: how many, where, and by which names", async () => {
  const N: Record<string, number> = {
    london: 33,
    nations: 4,
    regions: 12,
    england: 153,
    "england-2019": 151,
    counties: 48,
    scotland: 32,
    wales: 22,
    "northern-ireland": 11,
    states: 51,
    europe: 50,
    world: 197,
  };
  for (const s of placeSets()) {
    is(`${s.id}: ${N[s.id]} places`, s.places.length === N[s.id], String(s.places.length));
    is(`${s.id}: no two on one square`, new Set(s.places.map((p) => `${p.x},${p.y}`)).size === s.places.length);
    is(`${s.id}: ids are used once`, new Set(s.places.map((p) => p.id)).size === s.places.length);
    const all = new Map<string, string>(),
      two: string[] = [];
    for (const p of s.places)
      for (const n of [p.name, ...p.also]) {
        const k = plainName(n),
          had = all.get(k);
        if (had && had !== p.id) two.push(`${n}: ${had}, ${p.id}`);
        all.set(k, p.id);
        if (placeIn(s.id, n)?.id !== p.id) two.push(`${n} leads to ${placeIn(s.id, n)?.id}`);
      }
    is(`${s.id}: every name and code leads to one place`, !two.length, two.join("; "));
    if (s.parts) {
      const ids = Object.values(s.parts).flat();
      is(
        `${s.id}: every place is in one part`,
        ids.length === s.places.length && new Set(ids).size === ids.length && ids.every((i) => s.places.some((p) => p.id === i)),
        `${ids.length} ${ids.filter((i) => !s.places.some((p) => p.id === i))} ${s.places.filter((p) => !ids.includes(p.id)).map((p) => p.id)}`,
      );
    }
  }
});
