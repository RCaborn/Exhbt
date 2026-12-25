import type { Checked } from "../draw";
import { Graph } from "../draw/scene";
import type { Recipe } from "../recipe";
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
import type { Form } from "./types";

/** Every form that is a module of its own. A new one is one more file and one more line here (its id is in MORE_FORMS already). The order is the order offers are made in. */
export const LIST: readonly Form[] = [ranges, stay, spans, grid, scale, curve, places, sift, net, tree, cases, piles, panels];
export const formOf = (id: Recipe["form"] | string | undefined): Form | undefined => LIST.find((f) => f.id === id);
const EMPTY = { rows: 0, cols: [] };
/** A finished graph as the forms read it. */
export const read = (g: Checked): Graph => new Graph(g.recipe, g.data ?? (g.recipe.data && "in" in g.recipe.data ? g.recipe.data.in : EMPTY));
