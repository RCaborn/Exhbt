# One-off, second half: the imports.
import re,subprocess
E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine15/'
def rd(f): return open(E+f,encoding='utf-8').read()
def wr(f,s): open(E+f,'w',encoding='utf-8').write(s)
def sub(f,pairs):
    s=rd(f)
    for a,b in pairs:
        assert s.count(a)==1,(f,a,s.count(a))
        s=s.replace(a,b)
    wr(f,s)
sub('test/r15-picture-ask.mts',[('import { readFileSync } from "node:fs";','import { readFileSync } from "node:fs";\nimport { join } from "node:path";\nimport { PICTURED } from "./where";'),
  ('const req = createRequire(import.meta.url),','const req = createRequire(join(process.cwd(), "x.js")),')])
for f in ['read','slips','table']:
    sub(f'test/r15-picture-{f}.mts',[('import { fileURLToPath } from "node:url";\n',''),('import { end, is } from "./ok";','import { end, is } from "./ok";\nimport { PICTURED } from "./where";')])
sub('test/r15-asked-rules.mts',[('import { end, is } from "./ok";','import { end, is } from "./ok";\nimport { RULES, TRIED } from "./where";')])
for f in ['test/stages.mts','test/stages-second.mts']:
    s=rd(f); body=s.replace('import { join } from "node:path";\n','')
    if not re.search(r'(?<!\w)join\(',body): wr(f,body); print(f,'join no longer needed')
sub('test/r15-picture-kit.ts',[('const sharp = createRequire(import.meta.url)("sharp")','const sharp = createRequire(join(process.cwd(), "x.js"))("sharp")'),('import { createRequire } from "node:module";','import { createRequire } from "node:module";\nimport { join } from "node:path";')])
