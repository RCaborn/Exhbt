G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
s=open(G+'table.ts',encoding='utf8').read()
a='''export const sayCol = (t: Table, name: string) => {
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
i=s.index(a); print(repr(s[i-300:i]))
