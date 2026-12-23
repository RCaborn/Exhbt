// https on 8443 for every exhbt.co.uk name, on to the site, with the headers Cloudflare sends.
import https from "node:https"; import http from "node:http"; import { readFileSync } from "node:fs";
const Z = process.env.ZZ;
const agent = new http.Agent({ keepAlive: true });
https.createServer({ key: readFileSync(Z + "/key.pem"), cert: readFileSync(Z + "/cert.pem") }, (req, res) => {
  const ip = req.headers["x-test-ip"] ?? "198.51.100.7";
  const headers = { ...req.headers, "x-forwarded-proto": "https", "x-forwarded-for": ip, "cf-connecting-ip": ip }; delete headers["x-test-ip"];
  const up = http.request({ host: "127.0.0.1", port: 3000, method: req.method, path: req.url, headers, agent }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  up.on("error", (e) => { console.log(req.method, req.headers.host, req.url, e.message); if (!res.headersSent) res.writeHead(502); res.end(); });
  res.on("close", () => { if (!res.writableEnded) up.destroy(); });
  req.pipe(up);
}).listen(8443, "127.0.0.1");
