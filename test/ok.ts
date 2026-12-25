/** The smallest test helper: names what failed, and ends with 1 if anything did. */
let good = 0;
const bad: string[] = [];
export function is(name: string, ok: boolean, more = ""): void {
  if (ok) good++;
  else {
    bad.push(name);
    console.log(`FAIL ${name}${more ? `\n     ${more}` : ""}`);
  }
}
export function end(): void {
  console.log(`${good} passed, ${bad.length} failed`);
  if (bad.length) process.exitCode = 1;
}
