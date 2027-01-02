/**
 * What Cloudflare runs. `site` is the whole of Next's server as OpenNext builds it (npm run build:worker), and the door in front of
 * it hands a stranger a finished copy of a public page (lib/edge-copies.ts, decision 0064).
 * Every hour Cloudflare calls `scheduled` (wrangler.jsonc, `triggers`), which goes round the door and asks the same server for the
 * reminders before a renewal (lib/clock.ts, decision 0066).
 *
 * It is not TypeScript, so that the type check doesn't follow the import into the built server.
 */
import site from "./.open-next/worker.js";
import { onTheHour } from "./lib/clock";
import { door } from "./lib/edge-copies";

const worker = { fetch: door(site, () => caches.default), scheduled: onTheHour(site) };
export default worker;
