D='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def one(p,old,new):
    s=open(D+p,encoding='utf8').read(); assert s.count(old)==1,(p,s.count(old),old[:80]); open(D+p,'w',encoding='utf8').write(s.replace(old,new))
one('forms/index.ts','/** Forms with a name and no module yet','export const held = (id: string): boolean => HELD.has(id);\n/** Forms with a name and no module yet')
one('forms/one.ts','import { formOf, hold } from "./index";','import { held, hold } from "./index";')
one('forms/one.ts','if (formOf(id) || !Object.hasOwn(WAYS, id)) return undefined;','if (held(id) || !Object.hasOwn(WAYS, id)) return undefined;')
one('num.ts','if (half && h > 12 || h > 24 || Number(m[k + 1] ?? 0) > 59) return { d, grain: "day" };','if (half && h > 12 || h > 24 || Number(m[k + 1] ?? 0) > 59) return null; /* no clock says 25:70, so the cell is no date */')
print('done')
