import { cases } from "./cases";
import { curve } from "./curve";
import { grid } from "./grid";
import { net } from "./net";
import { places } from "./places";
import { panels } from "./panels";
import { piles } from "./piles";
import { ranges } from "./ranges";
import { scale } from "./scale";
import { sift } from "./sift";
import { spans } from "./spans";
import { stay } from "./stay";
import { tree } from "./tree";
import { hold } from "./index";
import type { Form } from "./types";

/** Every form that is a module of its own, for a server and for the tests. A new one is one more file, one more line here and one in one.ts (its id is in MORE_FORMS already). The order is the order offers are made in. */
export const LIST: readonly Form[] = [ranges, stay, spans, grid, scale, curve, places, sift, net, tree, cases, piles, panels];
hold(...LIST);
export { formOf, read } from "./index";
