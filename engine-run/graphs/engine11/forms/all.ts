import { asked } from "./asked";
import { agree } from "./agree";
import { band } from "./band";
import { boxes } from "./boxes";
import { build } from "./build";
import { cases } from "./cases";
import { classes } from "./classes";
import { clock } from "./clock";
import { control } from "./control";
import { course } from "./course";
import { curve } from "./curve";
import { evens } from "./evens";
import { events } from "./events";
import { family } from "./family";
import { field } from "./field";
import { grid } from "./grid";
import { levels } from "./levels";
import { net } from "./net";
import { panels } from "./panels";
import { path } from "./path";
import { people } from "./people";
import { piles } from "./piles";
import { placed } from "./placed";
import { places } from "./places";
import { prices } from "./prices";
import { quarters } from "./quarters";
import { ranges } from "./ranges";
import { ranked } from "./ranked";
import { scale } from "./scale";
import { sets } from "./sets";
import { sift } from "./sift";
import { spans } from "./spans";
import { stay } from "./stay";
import { thirds } from "./thirds";
import { tracks } from "./tracks";
import { tree } from "./tree";
import { volcano } from "./volcano";
import { orbit } from "./orbit";
import { pyramid } from "./pyramid";
import { skyline } from "./skyline";
import { funnel } from "./funnel";
import { spots } from "./spots";
import { round } from "./round";
import { stars } from "./stars";
import { vowels } from "./vowels";
import { hold } from "./index";
import { within } from "./within";
import type { Form } from "./types";

/** Every form that is a module of its own, for a server and for the tests. A new one is one more file, one more line here and one in one.ts (its id is in MORE_FORMS already). The order is the order offers are made in. */
export const LIST: readonly Form[] = hold(
  funnel,
  ranges,
  course,
  sets,
  levels,
  within,
  stay,
  spans,
  pyramid,
  agree,
  people,
  thirds,
  path,
  round,
  stars,
  vowels,
  orbit,
  clock,
  build,
  control,
  boxes,
  skyline,
  volcano,
  prices,
  classes,
  band,
  evens,
  placed,
  spots,
  events,
  ranked,
  grid,
  scale,
  family,
  curve,
  places,
  sift,
  net,
  tree,
  field,
  quarters,
  cases,
  piles,
  panels,
  tracks,
  asked,
);
export { formOf, read } from "./index";
