import { readdirSync, readFileSync } from "node:fs";
// A build names its files after what is in them and itself with a number: those names are taken out, and nothing else.
const plain = (h) => h.replace(/\/_next\/static\/[^"'\\ )]+/g, "FILE").replace(/"b":"[^"]+"/g, '"b":"BUILD"').replace(/\\"b\\":\\"[^"\\]+\\"/g, "BUILD").replace(/<!--[A-Za-z0-9_-]{15,}-->/g, "<!--BUILD-->");
let same = 0, raw = 0; const names = readdirSync("/tmp/pages/base");
for (const n of names) {
  const [a, b] = ["base", "here"].map((s) => readFileSync(`/tmp/pages/${s}/${n}`, "utf8")); if (a === b) raw++;
  const [x, y] = [plain(a), plain(b)];
  if (x === y) { same++; continue; }
  let i = 0; while (x[i] === y[i]) i++;
  console.log(`DB| ${n} differs: ${a.length} and ${b.length} long, ${x.length} and ${y.length} plain, at ${i}`); console.log("DB|   before:", x.slice(i - 90, i + 110).replace(/\n/g, " ")); console.log("DB|   now:   ", y.slice(i - 90, i + 110).replace(/\n/g, " "));
}
console.log(`DB| ${same} of ${names.length} pages are the same byte for byte with the build's own file names taken out; ${raw} with them left in. ${readFileSync("/tmp/pages/here/" + names[0], "utf8").includes("data-counted") ? "A LINE IS THERE" : "No line and no beacon's mark in them"}`);
