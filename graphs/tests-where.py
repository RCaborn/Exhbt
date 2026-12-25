# One-off: the engine's newer tests take their files' folder from test/where.ts, so that the site's copy can say its own.
import re,os
E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine15/'
def rd(f): return open(E+f,encoding='utf-8').read()
def wr(f,s): open(E+f,'w',encoding='utf-8').write(s)
def sub(f,pairs):
    s=rd(f)
    for a,b in pairs:
        assert s.count(a)>=1,(f,a)
        s=s.replace(a,b)
    wr(f,s)
s=rd('test/where.ts')
s=s.rstrip('\n')+'''
/** Pictures of graphs, each with the numbers it was drawn from. */
export const PICTURED = join(HERE, "r15-pictures");
/** Finished graphs of many kinds, zipped, for the tests of "How it was done". */
export const STAGED = join(HERE, "stages-graphs.json.gz");
/** The rules a plan is asked for by, as they were tried. */
export const RULES = join(HERE, "r15-asked-rules.txt");
/** The same rules beside the answers they were given. Not everybody has them. */
export const TRIED = join(NIGHT, "graphs/asked/rules4.txt");
'''
wr('test/where.ts',s)
sub('test/stages.mts',[
 ('const HERE = new URL(".", import.meta.url).pathname,\n  read = (f: string): string => (f.endsWith(".gz") ? gunzipSync(readFileSync(join(HERE, f))).toString("utf8") : readFileSync(join(HERE, f), "utf8")),\n  own = JSON.parse(read("own.json")) as (Checked & { id: string })[],',
  'const own = JSON.parse(readFileSync(OWN, "utf8")) as (Checked & { id: string })[],'),
 ('...JSON.parse(read("stages-graphs.json.gz")),','...JSON.parse(gunzipSync(readFileSync(STAGED)).toString("utf8")),'),
 ('import { end, is } from "./ok";','import { end, is } from "./ok";\nimport { OWN, STAGED } from "./where";'),
])
sub('test/stages-second.mts',[
 ('const HERE = new URL(".", import.meta.url).pathname,\n  ALL','const ALL'),
 ('readFileSync(join(HERE, "stages-graphs.json.gz"))','readFileSync(STAGED)'),
 ('import { end, is } from "./ok";','import { end, is } from "./ok";\nimport { STAGED } from "./where";'),
])
sub('test/r15-picture-ask.mts',[
 ('readFileSync(new URL("./r15-pictures/three.json", import.meta.url), "utf8")','readFileSync(join(PICTURED, "three.json"), "utf8")'),
])
sub('test/r15-picture-read.mts',[('const at = fileURLToPath(new URL("./r15-pictures/", import.meta.url));','const at = `${PICTURED}/`;')])
sub('test/r15-picture-slips.mts',[('const at = fileURLToPath(new URL("./r15-pictures/s2-", import.meta.url));','const at = `${PICTURED}/s2-`;')])
sub('test/r15-picture-table.mts',[('const at = fileURLToPath(new URL("./r15-pictures/", import.meta.url)),','const at = `${PICTURED}/`,')])
sub('test/r16-shape-kit.ts',[('const at = join(SHAPED, "..", "r15-pictures");','const at = PICTURED;'),('import { SHAPED } from "./where";','import { PICTURED, SHAPED } from "./where";')])
sub('test/r15-asked-rules.mts',[
 ('const kept = readFileSync(new URL("./r15-asked-rules.txt", import.meta.url), "utf8"),\n  tried = new URL("../../asked/rules4.txt", import.meta.url);','const kept = readFileSync(RULES, "utf8");'),
 ('if (existsSync(tried)) is("and the copy here is the one beside the answers", kept === readFileSync(tried, "utf8"));','if (existsSync(TRIED)) is("and the copy here is the one beside the answers", kept === readFileSync(TRIED, "utf8"));'),
])
for f in ['test/r15-picture-ask.mts','test/r15-picture-read.mts','test/r15-picture-slips.mts','test/r15-picture-table.mts','test/r15-asked-rules.mts','test/stages.mts','test/stages-second.mts','test/r16-shape-kit.ts','test/r15-picture-kit.ts']:
    s=rd(f); print(f); print('\n'.join('   '+l[:170] for l in s.split('\n') if re.match(r'^(import|\} from)',l)))
