import "./first-all";

/** Every kind of graph, ready to draw. A page that wants the least code imports core.ts, and brings first-all.ts itself where the graph needs it. */
export { LAYERS, counts, draw, drawn, layout, markSaid, miniOf, plural, readLook, rowsOf, spare, speak, table, thin } from "./core";
export type { Checked, Hits, Laid, Layer, Look, Options, Readout, Zoom } from "./core";
