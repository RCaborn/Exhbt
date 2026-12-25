/** The smallest test helper: names what failed, and ends with 1 if anything did. */
let good = 0;
const bad: string[] = [];
export function is(name: string, ok: boolean, ...found: (string | number | null | undefined)[]): void {
  const more = found.filter((f) => f !== "" && f !== null && f !== undefined).join(" ");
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
