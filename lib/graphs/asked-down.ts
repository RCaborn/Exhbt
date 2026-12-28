import { headingUnit, squash, unitFactor } from "./num";
import { measured } from "./measure";
import { unitOfHeading } from "./asked-axes";

/**
 * Whether a line runs along a place in depth or in height: down a core, a soil pit or a lake, up a mast or a mountain. Whoever works there reads it upright, with the surface at the top, so that is how
 * it is drawn (draw/asked/down.ts). A depth that somebody set, such as how deep the seeds were sown, is a treatment like any other and stays along the bottom, and so does everything in doubt.
 */
export type Down = "down" | "up";
/** What may stand before "depth" where the depth is a place: the thing that goes down, or how the place in it was taken. */
const GROUND =
    "soil|sediment|core|water|ice|firn|peat|bog|mud|sand|rock|lake|sea|ocean|borehole|well|profile|trench|pit|section|sampling|sampled|sample|slice|layer|horizon|probe|sensor|mean|average|mid|middle|midpoint|top|bottom|upper|lower",
  DEPTH = new RegExp(
    `^(?:(?:${GROUND})[\\s-]+){0,3}depths?(?:\\s+(?:(?:down|in|into|below|beneath|under|within|from|through|bgl)\\b.*|of\\s+(?:the\\s+)?(?:${GROUND})s?))?$|^distance\\s+(?:below|beneath|under|down)\\b(?!\\s+(?:slope|hill|stream|wind|river|the (?:slope|hill|road|beach|river|stream|track|page|table)))`,
    "i",
  ),
  HEIGHT =
    /^(?:(?:mean|average|site|plot|station) )?(?:altitude|elevation)s?(?:\s+(?:above|of the (?:site|plot|station)|in the)\b.*)?$|^(?:height|distance) (?:above|over) (?:the )?(?:ground|bed|sea|surface|soil|snow|floor|datum|water|river|stream|canopy|forest|roof)\b/i,
  /** A unit for a heading: "cm below surface". */ LONE =
    /^(?:mm|cm|m|metres|centimetres|millimetres)\s+(below|beneath|under|above|over)\s+(?:the\s+)?\p{L}/iu,
  SET =
    /\b(?:sow(?:n|ing)?|seed(?:ing)?|plant(?:ing|ed)?|cut(?:ting)?|tread|weld|milling|immersion|insertion|penetration|embedment|compression|indentation|burial)[\s-]+depths?\b|\bdepths? of (?:the )?(?:cuts?|field|burial|sowing|planting|insertion|immersion|indentation|penetration|compressions?)\b|\b(?:sown|planted|sowed) (?:at|to) (?:[\p{L}\d,.]+ ){0,5}depths?\b|\b(?:decision|search|max(?:imum)?|tree|network)[\s_]+depth\b/iu;
/** Water filled into a tank and soil into pots have the depth that somebody gave them, and nobody went down them: how fast a wave runs in 5 cm of water is read along the bottom. */
const FILLED = /\b(?:fill(?:ed|ing)?|pour(?:ed|ing)?|pots?|trays?|tanks?|flume)\b/i,
  WENT_DOWN = /\b(?:cores?|cored|boreholes?|profiles?|probes?|pits?|auger\w*|slices?|layers?|horizons?|lowered|below the surface)\b/i,
  /** And so has the height that something was let fall from. "The temperature dropped with height" lets nothing fall. */ LET_FALL =
    /\b(?:bounc\w+|drop height|(?:dropp(?:ed|ing)|releas(?:ed|ing)) (?:an? |the |it\b|them\b|each |every |(?:\w+ )?(?:balls?|mass(?:es)?|eggs?)\b|from (?:[\w-]+ ){0,3}heights?\b))/i;

/** "Depth in core, cm (2 to 78)" and "soil_depth_cm" without their units and what is in brackets. */
const bare1 = (t: string): string =>
  squash(
    headingUnit(measured(squash(t.replace(/_/g, " ")).replace(/\([^()]*\)|\[[^[\]]*\]/g, " ")).name)
      .short.replace(/\s*[,(;:].*$/, "")
      .replace(/\s+(?:mm|cm|m|km|ft)$/i, ""),
  );
const way = (name: string): Down | null => {
  const lone = LONE.exec(squash(name))?.[1];
  if (lone) return /above|over/i.test(lone) ? "up" : "down";
  const t = bare1(name);
  return DEPTH.test(t) ? "down" : HEIGHT.test(t) ? "up" : null;
};
/** "Elevation, m above sea level", "Metres below ground". */
const SAID = /(?:^|[,(]\s*)(mm|cm|m|km|ft|feet|metres|centimetres|millimetres)\b/i,
  LONG = (u: string | undefined): boolean => !!u && (/^(?:(?:centi|milli)?metres|feet)$/i.test(u) || unitFactor(u, "m") !== null);

const NUMBER = String.raw`(\d+(?:\.\d+)?)`,
  STRETCH = new RegExp(
    String.raw`(?:^|[\s(,:])${NUMBER}\s*(mm|cm|m)?(?:\s*(?:-|\u2013|\u2014|to)\s*${NUMBER}\s*(mm|cm|m)?)?(?:\s*(?:deep|down|depth))?\+?\)?$`,
    "i",
  ),
  SURFACE = /^(?:(?:at |the )*surface|ground level|top)$/i;
/** How far down each name begins, "0-5 cm", "Topsoil, 0 to 20 cm" or "Surface", and the unit they are in. Null where one of them says none. */
export function depthsOf(names: readonly string[]): { from: number[]; unit?: string } | null {
  let unit: string | undefined;
  const from = names.map((n) => {
    if (SURFACE.test(squash(n))) return 0;
    const m = STRETCH.exec(squash(n));
    if (!m) return null;
    unit ??= m[4] ?? m[2];
    return m[3] !== undefined && Number(m[3]) <= Number(m[1]) ? null : Number(m[1]);
  });
  return from.length > 1 && from.every((v): v is number => v !== null) && new Set(from).size === from.length
    ? { from, ...(unit ? { unit: unit.toLowerCase() } : {}) }
    : null;
}
const LAYER =
  /\b(?:layers?|horizons?|strat(?:um|a)|(?:top|sub)?soil|turf|litter|humus|peat|clay|loam|silt|sand|gravel|chalk|bedrock|depths?|deep)\b/i;
/** Rows that are layers with their depths, "Topsoil, 0 to 20 cm" and "Subsoil, 20 to 50 cm", from the top. `one` is what the plan calls a row. Null for any others: "Oak, 12 cm" beside "Ash, 8 cm". */
export function fromTop(names: readonly string[], one: string): number[] | null {
  const d = LAYER.test(`${names.join(". ")}. ${one}`) ? depthsOf(names) : null;
  return d?.unit ? d.from.map((_, k) => k).sort((a, b) => d.from[a]! - d.from[b]!) : null;
}

/** `called` is what the scale is called here, `heading` what the file calls it, and `steps` its names where it has names. */
export function downIn(
  called: string,
  heading: string,
  places: readonly (number | null)[],
  steps: readonly string[] | undefined,
  text: string,
): Down | null {
  const real = places.filter((v): v is number => v !== null),
    at = steps ? depthsOf(steps) : null,
    unit = [called, heading].map((t) => measured(t).unit ?? unitOfHeading(t.replace(/_/g, " "))).find(Boolean) ?? at?.unit ?? SAID.exec(called)?.[1];
  // The steps have to go one way already, from the least to the most.
  if (steps && (!at || at.from.some((v, k) => k && v <= at.from[k - 1]!))) return null;
  const said = way(called) ?? (steps && /^(?:(?:soil|sediment|rock|snow) )?(?:layer|horizon|slice)s?$/i.test(bare1(called)) ? "down" : null),
    // "height_m" of the file says less than "Height above ground", and "sowing_depth" says something else.
    own = /depth|height|altitude|elevation/i.test(heading) && !/^(?:depth|height)$/i.test(bare1(heading)) ? way(heading) : said;
  if (!said || own !== said || SET.test(`${called}. ${heading}`)) return null;
  // Heights and altitudes are lengths, and so is a depth: "Solar elevation, degrees" isn't. A depth without a unit may be a tree's or a search's.
  if (!LONG(unit) || (/^(?:mean |average )?depths?$/i.test(bare1(called)) && SET.test(text))) return null;
  if (said === "down" ? /^(?:[a-z]+ )?depths?$/i.test(bare1(called)) && FILLED.test(text) && !WENT_DOWN.test(text) : LET_FALL.test(text)) return null;
  // Depths written as heights, "-5" and "-10", have the surface at their upper end.
  return said === "down" && !steps && real.length > 0 && Math.max(...real) <= 0 && Math.min(...real) < 0 ? "up" : said;
}
