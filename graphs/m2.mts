import { writeFileSync } from "node:fs";
const E = process.argv[2]!, out = process.argv[3]!;
const more1 = (await import(`${E}/test/break6/more1`)).default as any[]; const { run } = await import(`${E}/test/break6/kit`); const { figure } = await import(`${E}/draw/figure`); const { GRAPH_CSS } = await import(`${E}/draw/css`);
const c = more1.find((q) => q.id === "M2"); const { d } = await run(c); const f = figure(d.plain ?? d.every, [680, 340]);
writeFileSync(out, `<!doctype html><meta charset=utf8><style>body{margin:24px;font:16px Inter,Arial;background:#fff;width:1080px}</style><style>${GRAPH_CSS}</style>${f.html}`); console.log(Object.keys(f), f.html.length);
