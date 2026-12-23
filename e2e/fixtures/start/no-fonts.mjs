// Stands in for next/font/google where a page is drawn outside Next (./home-slots.mts): every font is a name.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Module = require("node:module");
const load = Module._load;
const font = () => ({ className: "font", variable: "font", style: { fontFamily: "font" } });
Module._load = function (id, ...rest) {
  return id === "next/font/google" ? new Proxy({}, { get: (_, key) => (key === "__esModule" ? true : font) }) : load.call(this, id, ...rest);
};
// tsx writes React.createElement for this tsconfig (jsx: preserve), and Next's own compiler needs no import for it.
globalThis.React = require("react");
