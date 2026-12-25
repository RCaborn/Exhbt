D='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def one(p,old,new):
    s=open(D+p,encoding='utf8').read(); assert s.count(old)==1,(p,s.count(old),old[:80]); open(D+p,'w',encoding='utf8').write(s.replace(old,new))
one('forms/index.ts','import type { Recipe } from "../recipe";','import { MORE_FORMS, type Recipe } from "../recipe";')
one('forms/index.ts','export const formOf = (id: Recipe["form"] | string | undefined): Form | undefined => (id === undefined ? undefined : HELD.get(id));','''/** Forms with a name and no module yet: a recipe that names one of them draws nothing. */
const UNMADE = ["clock", "build", "thirds", "field", "path"];
/** The form of that name, or nothing where draw/ itself draws it. Asking before its code is there is a mistake in the page and says so: an empty picture in place of a good one would not. */
export function formOf(id: Recipe["form"] | string | undefined): Form | undefined {
  const f = id === undefined ? undefined : HELD.get(id); if (!f && (MORE_FORMS as readonly (string | undefined)[]).includes(id) && !UNMADE.includes(id!)) throw new Error(`The code that draws "${id}" isn't loaded: fetchForm in one.ts, or all.ts`); return f;
}''')
one('recipe.ts','found through forms/index.ts. The last six have no module yet, and a recipe that names one of them draws nothing.','found through forms/index.ts, which says which five of them have no module yet.')
