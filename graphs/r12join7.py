G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/'
def edit(p,*pairs):
    s=open(G+p,encoding='utf8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:90]); s=s.replace(a,b)
    open(G+p,'w',encoding='utf8').write(s)
edit('engine6/test/pdf-tables.mts',
('import { dirname, join } from "node:path";\nimport { fileURLToPath } from "node:url";\n','import { join } from "node:path";\n',1),
('import { end, is } from "./ok";\n','import { end, is } from "./ok";\nimport { PDFS } from "./where";\n',1),
('const HERE = dirname(fileURLToPath(import.meta.url)),\n  { OPS } = await getResolvedPDFJS(),','const { OPS } = await getResolvedPDFJS(),',1),
('readdirSync(join(HERE, "pdf"))','readdirSync(PDFS)',1),
('join(HERE, "pdf", ','join(PDFS, ',2))
edit('port7.mjs',
('export const DRAW = join(process.cwd(), "components/graphs/draw");\n','export const DRAW = join(process.cwd(), "components/graphs/draw");\nexport const PDFS = join(FIXTURES, "pdf");\n',1),
('bytes.set("e2e/fixtures/graphs/haiku-answers.json",','for (const f of existsSync(join(FROM, "test/pdf")) ? readdirSync(join(FROM, "test/pdf")).filter((q) => /\\.(?:pdf|json)$/.test(q)) : []) bytes.set(`e2e/fixtures/graphs/pdf/${f}`, readFileSync(join(FROM, "test/pdf", f)));\nbytes.set("e2e/fixtures/graphs/haiku-answers.json",',1))
print('ok')
