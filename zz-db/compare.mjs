import { readdirSync, readFileSync } from "node:fs";
// A build names its files after what is in them, and numbers its modules and itself: those are taken out, and nothing else.
const plain = (h) => h.replace(/I\[\d+,/g, "I[N,").replace(/static\/(?:chunks|css|media)\/[^"'\\ ]+/g, "FILE").replace(/"b":"[^"]+"/g, '"b":"BUILD"').replace(/\\"b\\":\\"[^"\\]+\\"/g, "BUILD").replace(/<!--[A-Za-z0-9_-]{15,}-->/g, "<!--BUILD-->");
// What a browser draws: the page with its scripts and the lines that fetch files taken out.
const drawn = (h) => plain(h).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "").replace(/<link\b[^>]*>/g, "");
let same = 0, raw = 0, seen = 0, shown = 0; const names = readdirSync("/tmp/pages/base");
for (const n of names) {
  const [a, b] = ["base", "here"].map((s) => readFileSync(`/tmp/pages/${s}/${n}`, "utf8"));
  if (a === b) raw++; if (a.length === b.length) seen++; if (drawn(a) === drawn(b)) shown++;
  const [x, y] = [plain(a), plain(b)];
  if (x === y) { same++; continue; }
  if (names.indexOf(n) % 11) continue;
  let i = 0; while (x[i] === y[i]) i++;
  const k = (h) => (h.match(/<script[^>]+src=/g) ?? []).length;
  console.log(`DB| ${n} differs: ${a.length} and ${b.length} long, ${k(a)} and ${k(b)} script files, first at ${i}`); console.log("DB|   before:", x.slice(i - 90, i + 160).replace(/\n/g, " ")); console.log("DB|   now:   ", y.slice(i - 90, i + 160).replace(/\n/g, " "));
}
console.log(`DB| ${same} of ${names.length} pages are the same byte for byte once the build's own file names and numbers are taken out; ${seen} are the same length; ${raw} the same with the names left in; ${shown} draw the same markup. ${names.some((n) => readFileSync("/tmp/pages/here/" + n, "utf8").includes("data-counted")) ? "A LINE IS THERE" : "None has the line"}.`);
