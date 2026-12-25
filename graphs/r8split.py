import re,os,glob
D='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def rd(p): return open(D+p,encoding='utf8').read()
def wr(p,s): open(D+p,'w',encoding='utf8').write(s)
idx=rd('forms/index.ts')
imps=[l for l in idx.split('\n') if re.match(r'import \{ \w+ \} from "\./\w+";',l)]
names=[re.match(r'import \{ (\w+) \} from "\./(\w+)";',l).groups() for l in imps]
lst=re.search(r'export const LIST: readonly Form\[\] = \[(.*?)\];',idx).group(1)
wr('forms/index.ts','''import type { Checked } from "../draw";
import { Graph } from "../draw/scene";
import type { Recipe } from "../recipe";
import type { Form } from "./types";

/**
 * The forms this program has loaded. A server loads every one of them (all.ts). A page in a browser fetches the one its
 * graph is drawn in and no other (one.ts): a dozen ways of drawing weigh more than everything else a graph needs.
 */
const HELD = new Map<string, Form>();
export function hold(...forms: readonly Form[]): void { for (const f of forms) HELD.set(f.id, f); }
export const formOf = (id: Recipe["form"] | string | undefined): Form | undefined => (id === undefined ? undefined : HELD.get(id));
const EMPTY = { rows: 0, cols: [] };
/** A finished graph as the forms read it. */
export const read = (g: Checked): Graph => new Graph(g.recipe, g.data ?? (g.recipe.data && "in" in g.recipe.data ? g.recipe.data.in : EMPTY));
''')
wr('forms/all.ts','\n'.join(imps)+'''
import { hold } from "./index";
import type { Form } from "./types";

/** Every form that is a module of its own, for a server and for the tests. A new one is one more file, one more line here and one in one.ts (its id is in MORE_FORMS already). The order is the order offers are made in. */
export const LIST: readonly Form[] = ['''+lst+'''];
hold(...LIST);
export { formOf, read } from "./index";
''')
ways=', '.join(f'{n}: async () => (await import("./{f}")).{n}' for n,f in names)
wr('forms/one.ts','''import { formOf, hold } from "./index";
import type { Form } from "./types";

/** Where each form's code is, for a page that fetches only what it draws. */
const WAYS: Record<string, () => Promise<Form>> = { '''+ways+''' };
const COMING = new Map<string, Promise<void>>();
/** Whether a graph in this form has to wait for its code: the promise of it, or nothing where the page has it already or draw/ itself draws the form. A fetch that failed is tried again the next time somebody asks. */
export function fetchForm(id: string): Promise<void> | undefined {
  if (formOf(id) || !Object.hasOwn(WAYS, id)) return undefined; const had = COMING.get(id); if (had) return had;
  const p = WAYS[id]!().then((f) => { hold(f); }).finally(() => { COMING.delete(id); }); COMING.set(id, p); return p;
}
''')
for p in ['graph5.ts','offers.ts']:
    s=rd(p); assert s.count('import { formOf, LIST } from "./forms";')==1; wr(p,s.replace('import { formOf, LIST } from "./forms";','import { formOf, LIST } from "./forms/all";'))
n=0
for f in glob.glob(D+'test/*.ts')+glob.glob(D+'test/*.mts'):
    s=open(f,encoding='utf8').read(); t=re.sub(r'(import \{[^}]*\} from ")\.\./forms(";)',r'\1../forms/all\2',s)
    if t!=s: open(f,'w',encoding='utf8').write(t); n+=1
print(len(names),'forms;',n,'tests changed')
