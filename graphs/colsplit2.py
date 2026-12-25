G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
s=open(G+'table.ts',encoding='utf8').read()
a='''/** A column's name in a sentence. */
export const sayCol = (t: Table, name: string) => {
  const c = t.cols.find((q) => q.name === name);
  return c?.say ?? plainName(c?.name ?? name);
};
export const numeric = (c: Col) => c.type === "number" || (c.type === "group" && !!c.num);
/** A row that is called "None" has a name: the group that got none. */
export const has = (c: Col, i: number) =>
  c.num
    ? !Number.isNaN(c.num[i]!)
    : c.lv
      ? c.lv[i]! >= 0
      : c.raw[i] !== "" && (!isGap(c.raw[i]!) || (c.type === "label" && /^(?:none|nil)$/i.test(c.raw[i]!)));
'''
assert s.count(a)==1
s=s.replace(a,'export { has, numeric, sayCol } from "./col";\n')
b='import { namesColumn } from "./reader";\n'; assert s.count(b)==1
s=s.replace(b,'import { has } from "./col";\n'+b)
open(G+'table.ts','w',encoding='utf8').write(s)
open(G+'col.ts','w',encoding='utf8').write('''import { isGap, plainName } from "./num";
import type { Col, Table } from "./table";

/*
 * What a page needs to know of a column once its table is read. Every form asks for these, and a form's code goes to whoever opens
 * a page with its graph on it, so they stand apart from the code that reads files.
 */

'''+a)
k=open(G+'forms/kit.ts',encoding='utf8').read(); c='import { has, sayCol, type Col, type Table } from "../table";\n'; assert k.count(c)==1
k=k.replace(c,'import { has, sayCol } from "../col";\nimport type { Col, Table } from "../table";\n'); open(G+'forms/kit.ts','w',encoding='utf8').write(k)
print('ok')
