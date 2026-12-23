import Module from "node:module";

/**
 * components/portfolio/themeFonts.ts for a test that opens no page. It loads its faces through next/font, which only
 * exists in a build, so each face stands in here as its own name, and the options each was asked for with are kept.
 */
export const fontCalls: Record<string, unknown> = {};

const face = (name: string) => (options: unknown) => {
  fontCalls[name] = options;
  return { style: { fontFamily: `[${name}]` }, className: name, variable: `--${name}` };
};
type Loader = { _load: (request: string, ...rest: unknown[]) => unknown };
const loader = Module as unknown as Loader;
const load = loader._load;
loader._load = function (request, ...rest) {
  if (request === "next/font/google") return new Proxy({}, { get: (_t, name) => face(String(name)) });
  if (request === "next/font/local") return face("local");
  return load.call(this, request, ...rest);
};

// eslint-disable-next-line @typescript-eslint/no-require-imports -- after the stand-in above, which an import would run before
export const lookFonts = require("../../components/portfolio/themeFonts") as typeof import("../../components/portfolio/themeFonts");
loader._load = load;
