// On Cloudflare a route's address is the address in the browser. `next start` calls it localhost:3000, so it is told to go by the Host header. This run only.
import { readFileSync, writeFileSync } from "node:fs";
const fix = (file, from, to) => { const s = readFileSync(file, "utf8"); if (!s.includes(from)) { console.log("DB| no place to patch in", file); process.exit(1); } writeFileSync(file, s.replace(from, to)); };
const at = "node_modules/next/dist/server/";
fix(at + "lib/router-utils/resolve-routes.js", "const initUrl = config.experimental.trustHostHeader ?", "const initUrl = req.headers.host ? `${protocol}://${req.headers.host}${req.url}` : config.experimental.trustHostHeader ?");
fix(at + "next-server.js", "const initUrl = this.fetchHostname && this.port ?", "const initUrl = req.headers.host ? `${protocol}://${req.headers.host}${req.url}` : this.fetchHostname && this.port ?");
fix(at + "next-server.js", "://${this.fetchHostname || 'localhost'}:${this.port}${locale", "://${params.request.headers.host || 'localhost:3000'}${locale");
