/**
 * What Cloudflare runs. `site` is the whole of Next's server as OpenNext builds it (npm run build:worker), and the door in front of
 * it hands a stranger a finished copy of a public page (lib/edge-copies.ts, decision 0064).
 *
 * It is not TypeScript, so that the type check doesn't follow the import into the built server.
 */
import site from "./.open-next/worker.js";
import { door } from "./lib/edge-copies";

const worker = { fetch: door(site, () => caches.default) };
export default worker;
